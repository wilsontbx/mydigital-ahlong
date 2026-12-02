'use client';

import { useState } from 'react';
import Link from 'next/link';
import { tripDayLabel } from '@/lib/utils/dateFormat';
import toast from 'react-hot-toast';
import CategoryIcon from '@/components/ui/CategoryIcon';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { deleteCashEntry } from '@/lib/services/cashService';
import { formatCurrency } from '@/lib/utils/currency';
import type { CashEvent } from '@/lib/utils/cashWallet';
import type { CashEntry, GroupMember } from '@/lib/types';
import Avatar from '@/components/ui/Avatar';
import { formatRate } from '@/lib/utils/cashWallet';
import { routes } from '@/lib/routes';

interface CashActivityProps {
  events: CashEvent[];
  groupId: string;
  groupCurrency: string;
  /** Trip start (yyyy-MM-dd), so days read "Day 3 · Sat 14 Mar" like the expense list. */
  tripStart?: string;
  /** The wallet's owner — its entries live under groups/{groupId}/members/{owner}. */
  walletId: string;
  /** A shared wallet: show who added each entry or paid each expense. */
  shared?: { members: Record<string, GroupMember>; memberIds: string[] };
  /** Called after a top-up or adjustment is deleted (deleting a costed top-up changes your average rate). */
  onDeleted?: (entry: CashEntry) => void;
}


/** Timeline of everything that moved the wallet: top-ups, counts, and cash expenses. */
export default function CashActivity({ events, groupId, groupCurrency, walletId, shared, onDeleted, tripStart }: CashActivityProps) {
  const [confirming, setConfirming] = useState<Extract<CashEvent, { kind: 'topup' | 'adjust' }> | null>(null);
  const [deleting, setDeleting] = useState(false);
  // Tap a top-up or count to reveal Delete — one open at a time, like the expense list
  const [openKey, setOpenKey] = useState<string | null>(null);

  const handleDelete = async () => {
    if (!confirming?.entry.id) return;
    setDeleting(true);
    try {
      await deleteCashEntry(groupId, walletId, confirming.entry.id);
      toast.success(confirming.kind === 'topup' ? 'Top-up deleted' : 'Adjustment deleted');
      onDeleted?.(confirming.entry);
      setConfirming(null);
    } catch {
      toast.error('Couldn’t delete. Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  // Shared wallets: a small avatar for who added it (older entries without `by` are the owner's)
  const who = (uid: string) => shared && (
    <Avatar uid={uid} name={shared.members[uid]?.displayName || 'Former member'} memberIds={shared.memberIds} size="xs" />
  );

  // Group by day, keeping the newest-first order
  const days: { date: string; items: CashEvent[] }[] = [];
  for (const e of events) {
    const last = days[days.length - 1];
    if (last && last.date === e.date) last.items.push(e);
    else days.push({ date: e.date, items: [e] });
  }

  return (
    <>
      <div className="space-y-3">
        {days.map((day) => (
          <div key={day.date || 'none'}>
            <p className="text-xs font-semibold text-fg-muted mb-1">{day.date ? tripDayLabel(day.date, tripStart) : 'No date'}</p>
            <ul className="divide-y divide-line">
              {day.items.map((e) => {
                const positive = e.amount > 0;
                const amountCls = positive ? 'text-positive' : 'text-fg';
                const amountText = `${positive ? '+' : '−'}${formatCurrency(Math.abs(e.amount), e.currency)}`;

                if (e.kind === 'expense') {
                  return (
                    <li key={e.key}>
                      <Link
                        href={routes.editExpense(groupId, e.expense.id!, routes.cash(groupId))}
                        className="bleed px-2 py-2.5 flex items-center gap-3 rounded-xl hover:bg-surface-hover transition-colors focus-ring"
                      >
                        <CategoryIcon category={e.expense.category} size="sm" />
                        {/* Everything here is cash, so no "Paid in cash" — only a pending rate is worth saying */}
                        <span className="flex-1 min-w-0">
                          <span className="block text-sm font-medium text-fg truncate">{e.expense.description}</span>
                          {!e.expense.base && <span className="block text-xs text-owe font-medium">Rate pending</span>}
                        </span>
                        {who(e.expense.paidBy)}
                        <span className={`shrink-0 text-sm font-semibold tabular-nums ${amountCls}`}>{amountText}</span>
                      </Link>
                    </li>
                  );
                }

                const isTopup = e.kind === 'topup';
                const rate = isTopup && e.entry.cost ? e.entry.amount / e.entry.cost.amount : null;
                const isOpen = openKey === e.key;
                return (
                  <li key={e.key}>
                    <button
                      type="button"
                      onClick={() => setOpenKey(isOpen ? null : e.key)}
                      aria-expanded={isOpen}
                      className="bleed px-2 py-2.5 flex items-center gap-3 rounded-xl text-left hover:bg-surface-hover transition-colors focus-ring"
                    >
                      <span
                        className={`h-8 w-8 shrink-0 rounded-lg inline-flex items-center justify-center text-base ${
                          isTopup ? 'bg-positive-soft' : 'bg-surface-muted'
                        }`}
                        aria-hidden
                      >
                        {isTopup ? '🏧' : '🧮'}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-medium text-fg line-clamp-2 break-words">
                          {e.entry.note || (isTopup ? 'Added cash' : 'Cash count')}
                        </span>
                        {/* Wraps instead of truncating so the rate is never cut off */}
                        <span className="block text-xs text-fg-muted">
                          {isTopup
                            ? e.entry.cost
                              ? <>Cost {formatCurrency(e.entry.cost.amount, e.entry.cost.currency)} · <span className="whitespace-nowrap">1 {groupCurrency} = {formatRate(rate!)} {e.currency}</span></>
                              : 'Top-up'
                            : 'Adjusted after counting'}
                        </span>
                      </span>
                      {who(e.entry.by ?? walletId)}
                      <span className={`shrink-0 text-sm font-semibold tabular-nums ${amountCls}`}>{amountText}</span>
                    </button>
                    {isOpen && (
                      <div className="pb-2.5 pl-11">
                        <button
                          type="button"
                          onClick={() => setConfirming(e)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold h-9 px-3.5 rounded-lg text-danger bg-danger-soft hover:opacity-90 transition-opacity focus-ring"
                        >
                          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                          Delete {isTopup ? 'top-up' : 'adjustment'}
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      <ConfirmDialog
        isOpen={confirming !== null}
        onClose={() => setConfirming(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title={confirming?.kind === 'topup' ? 'Delete this top-up?' : 'Delete this adjustment?'}
        confirmLabel="Delete"
      >
        {confirming && (
          <p>
            <span className="font-semibold text-fg">
              {confirming.amount > 0 ? '+' : '−'}{formatCurrency(Math.abs(confirming.amount), confirming.currency)}
            </span>{' '}
            ({confirming.entry.note || (confirming.date ? tripDayLabel(confirming.date, tripStart) : 'No date')}) will be removed and your cash on hand recalculated.
            {confirming.kind === 'topup' && confirming.entry.cost
              ? ` Your average ${confirming.currency} rate changes too, so your ${confirming.currency} cash expenses will be re-priced.`
              : ''}
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}
