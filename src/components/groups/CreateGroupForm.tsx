'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/contexts/AuthContext';
import { useGroups } from '@/lib/hooks/useGroups';
import { createGroup } from '@/lib/services/groupService';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import CurrencyPicker from '@/components/ui/CurrencyPicker';
import toast from 'react-hot-toast';
import type { Group } from '@/lib/types';
import { routes } from '@/lib/routes';

const CATEGORIES: { value: Group['category']; label: string; icon: string }[] = [
  { value: 'travel', label: 'Trip', icon: '✈️' },
  { value: 'household', label: 'Household', icon: '🏠' },
  { value: 'couple', label: 'Couple', icon: '💑' },
  { value: 'other', label: 'Other', icon: '📋' },
];

export default function CreateGroupForm() {
  const { user } = useAuth();
  const router = useRouter();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<Group['category']>('travel');
  // Start from the currency of your most recent group (you likely live in it); MYR before any group
  const { groups } = useGroups();
  const [currencyChoice, setCurrency] = useState<string | null>(null);
  const currency = currencyChoice ?? groups[0]?.currency ?? 'MYR';
  const [showDescription, setShowDescription] = useState(false);
  // Dates matter for a trip (tap a day when adding) — a household or couple runs on with no end
  const hasDates = category === 'travel' || category === 'other';
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (hasDates && startDate && endDate && endDate < startDate) {
      toast.error('The end date is before the start date.');
      return;
    }
    setLoading(true);

    // Navigate optimistically — the real-time listener will show data when it arrives
    const groupPromise = createGroup(name.trim(), description.trim(), category, currency, hasDates ? startDate : '', hasDates ? endDate : '', {
      uid: user.uid,
      displayName: user.displayName || 'User',
    });

    groupPromise
      .then((groupId) => {
        toast.success(`“${name.trim()}” is ready. Share the invite code to add friends.`);
        router.push(routes.group(groupId));
      })
      .catch((err) => {
        toast.error(err instanceof Error ? err.message : 'Couldn’t create the group. Please try again.');
        setLoading(false);
      });

    // Navigate to dashboard immediately so user isn't stuck
    router.push('/dashboard');
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <Input
        label="Group name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="e.g. Langkawi trip"
        maxLength={60}
        required
        autoFocus
      />
      {showDescription ? (
        <Input
          label="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="e.g. Beach weekend with the uni gang"
          maxLength={120}
          autoFocus
        />
      ) : (
        <button type="button" onClick={() => setShowDescription(true)} className="-mt-2 text-sm font-semibold text-accent hover:underline">
          + Add a description
        </button>
      )}

      <fieldset>
        <legend className="block text-sm font-medium text-fg-2 mb-1.5">What’s it for?</legend>
        {/* One row of four on any phone — icon over the word */}
        <div className="grid grid-cols-4 gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.value}
              type="button"
              onClick={() => setCategory(cat.value)}
              aria-pressed={category === cat.value}
              className="chip !flex-col justify-center !gap-0.5 !rounded-xl !px-1 !py-2 !text-xs focus-ring"
            >
              <span aria-hidden className="text-lg leading-none">{cat.icon}</span> {cat.label}
            </button>
          ))}
        </div>
      </fieldset>

      {hasDates && (
        <fieldset>
          <legend className="block text-sm font-medium text-fg-2 mb-1.5">Dates (optional)</legend>
          <div className="grid grid-cols-2 gap-3">
            <Input
              type="date"
              aria-label="Start date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
            <Input
              type="date"
              aria-label="End date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              min={startDate}
            />
          </div>
          <p className="mt-1.5 text-xs text-fg-muted">
            Then you can tap a day when adding expenses.
          </p>
        </fieldset>
      )}

      <CurrencyPicker
        label="Main currency"
        hint="Balances are shown in this. You can still pay in others."
        value={currency}
        onChange={setCurrency}
      />

      <Button type="submit" loading={loading} size="lg" className="w-full">
        Create group
      </Button>
    </form>
  );
}
