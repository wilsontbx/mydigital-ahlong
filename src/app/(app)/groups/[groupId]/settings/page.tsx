'use client';

import { use, useState } from 'react';
import { useRouter } from 'next/navigation';
import { format, parseISO } from 'date-fns';
import { useGroup } from '@/lib/hooks/useGroup';
import { useExpenses } from '@/lib/hooks/useExpenses';
import { useAuth } from '@/lib/contexts/AuthContext';
import { updateGroup, deleteGroup } from '@/lib/services/groupService';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { PageSpinner } from '@/components/ui/Spinner';
import Card from '@/components/ui/Card';
import BackLink from '@/components/ui/BackLink';
import NotFound from '@/components/ui/NotFound';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import MemberList from '@/components/groups/MemberList';
import InviteCodeDisplay from '@/components/groups/InviteCodeDisplay';
import toast from 'react-hot-toast';
import { routes } from '@/lib/routes';

export default function GroupSettingsPage({ params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = use(params);
  const { group, loading } = useGroup(groupId);
  const { expenses, loading: expensesLoading } = useExpenses(groupId);
  const { user } = useAuth();
  const router = useRouter();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const [descriptionOpen, setDescriptionOpen] = useState(false);


  if (loading || expensesLoading) {
    return <PageSpinner />;
  }

  if (!group) {
    return <NotFound />;
  }

  if (!initialized) {
    setName(group.name);
    setDescription(group.description);
    setStartDate(group.startDate || '');
    setEndDate(group.endDate || '');
    setInitialized(true);
  }

  const isOwner = user?.uid === group.createdBy;
  const resetForm = () => {
    setName(group.name);
    setDescription(group.description || '');
    setStartDate(group.startDate || '');
    setEndDate(group.endDate || '');
    setDescriptionOpen(false);
  };

  // Days that have expenses — the dates can't be narrowed past them
  const expenseDateSet = new Set<string>();
  expenses.forEach((e) => {
    e.dates.forEach((d) => expenseDateSet.add(d));
  });

  // Check if new date range would exclude existing expenses
  const getExcludedExpenseDates = (newStart: string, newEnd: string): string[] => {
    if (!newStart || !newEnd) return [];
    return Array.from(expenseDateSet).filter((d) => d < newStart || d > newEnd);
  };

  const excludedDates = getExcludedExpenseDates(startDate, endDate);

  const handleSave = async () => {
    if (excludedDates.length > 0) {
      toast.error('Some expenses fall outside these dates. Move or delete them first.');
      return;
    }

    setSaving(true);
    try {
      await updateGroup(groupId, {
        name,
        description,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      } as Record<string, unknown>);
      toast.success('Changes saved');
    } catch {
      toast.error('Couldn’t save your changes. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!user) return;
    setDeleting(true);
    try {
      await deleteGroup(groupId, user.uid);
      toast.success('Group deleted');
      router.push('/dashboard');
    } catch {
      toast.error('Couldn’t delete the group. Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  const infoDirty =
    name !== group.name ||
    description !== (group.description || '') ||
    startDate !== (group.startDate || '') ||
    endDate !== (group.endDate || '');

  // Empty description: offer it as a link instead of an empty box
  const showDescription = descriptionOpen || description !== '';

  return (
    <div className="max-w-xl mx-auto">
      <BackLink href={routes.group(groupId)}>{group.name}</BackLink>
      <h1 className="text-2xl font-bold tracking-tight text-fg mb-5">Settings</h1>

      <div className="space-y-4">
        <Card title="Details">
          <form
            className="space-y-4"
            onSubmit={(e) => { e.preventDefault(); if (infoDirty && name.trim() && excludedDates.length === 0) handleSave(); }}
          >
            <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required />
            {showDescription ? (
              <Input label="Description" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={120} autoFocus={descriptionOpen && !group.description} />
            ) : (
              <button type="button" onClick={() => setDescriptionOpen(true)} className="-mt-1 text-sm font-semibold text-accent hover:underline">
                + Add a description
              </button>
            )}

            <fieldset>
              <legend className="block text-sm font-medium text-fg-2 mb-1.5">Dates</legend>
              <div className="grid grid-cols-2 gap-3">
                <Input type="date" aria-label="Start date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                <Input type="date" aria-label="End date" value={endDate} onChange={(e) => setEndDate(e.target.value)} min={startDate} />
              </div>

              {/* Only speak up when the new dates would leave expenses outside them */}
              {excludedDates.length > 0 && (
                <div role="alert" className="mt-2 p-3 bg-danger-soft rounded-lg text-sm text-danger">
                  <p className="font-semibold">
                    {excludedDates.length === 1 ? '1 day with expenses falls' : `${excludedDates.length} days with expenses fall`} outside these dates:
                  </p>
                  <p className="mt-1">
                    {excludedDates.sort().slice(0, 5).map((d) => format(parseISO(d), 'EEE d MMM')).join(', ')}
                    {excludedDates.length > 5 && ` and ${excludedDates.length - 5} more`}
                  </p>
                  <p className="mt-1 text-xs">Move or delete those expenses, or widen the dates.</p>
                </div>
              )}
            </fieldset>

            <p className="text-xs text-fg-muted">
              Balances are in {group.currency}.
            </p>

            {/* Appears once there's something to save */}
            {infoDirty && (
              <div className="flex gap-2">
                <Button type="submit" loading={saving} disabled={excludedDates.length > 0 || !name.trim()}>
                  Save changes
                </Button>
                <Button type="button" variant="ghost" onClick={resetForm} disabled={saving}>
                  Undo
                </Button>
              </div>
            )}
          </form>
        </Card>

        {/* Who's in, and how to add more — one place */}
        <Card title={`Members (${group.memberIds.length})`}>
          <MemberList members={group.members} memberIds={group.memberIds} currentUserId={user?.uid} />
          <div className="mt-4 pt-4 border-t border-line">
            <p className="text-sm font-medium text-fg-2 mb-2">Invite friends</p>
            <InviteCodeDisplay code={group.inviteCode} groupName={group.name} />
          </div>
        </Card>

        {/* Rare and final, so quiet: the dialog does the warning */}
        {isOwner && (
          <div className="pt-2 flex justify-center">
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg text-sm font-semibold text-danger hover:bg-danger-soft focus-ring"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
              Delete group
            </button>
          </div>
        )}
      </div>

      <ConfirmDialog
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
        loading={deleting}
        title={`Delete “${group.name}”?`}
        confirmLabel="Delete group"
      >
        <p>
          All {expenses.length} {expenses.length === 1 ? 'expense' : 'expenses'} and balances will be removed for{' '}
          {group.memberIds.length === 1 ? 'you' : `all ${group.memberIds.length} members`}.
        </p>
        <p className="text-fg-muted">This can’t be undone.</p>
      </ConfirmDialog>
    </div>
  );
}
