'use client';

import { formatCurrency } from '@/lib/utils/currency';
import type { Expense, GroupMember } from '@/lib/types';
import { baseAmountOf } from '@/lib/utils/expenseMath';

interface Props {
  expenses: Expense[];
  members: Record<string, GroupMember>;
  memberIds: string[];
  currency: string;
  currentUserId?: string;
}

// Under this, someone counts as even (absorbs rounding from splits)
const EPSILON = 0.005;

export default function PaidVsShare({ expenses, members, memberIds, currency, currentUserId }: Props) {
  const paid: Record<string, number> = {};
  const share: Record<string, number> = {};

  expenses.forEach((e) => {
    paid[e.paidBy] = (paid[e.paidBy] || 0) + baseAmountOf(e);
    Object.entries(e.base?.shares || {}).forEach(([uid, amt]) => {
      share[uid] = (share[uid] || 0) + amt;
    });
  });

  // Include current members plus anyone who appears in expenses (e.g. left the group)
  const ids = Array.from(new Set([...memberIds, ...Object.keys(paid), ...Object.keys(share)]));

  const rows = ids
    .map((uid) => {
      const p = paid[uid] || 0;
      const s = share[uid] || 0;
      return {
        uid,
        name: uid === currentUserId ? 'You' : members[uid]?.displayName || 'Unknown',
        paid: p,
        share: s,
        net: p - s,
      };
    })
    .filter((r) => r.paid > 0 || r.share > 0)
    .sort((a, b) => b.net - a.net);

  if (rows.length === 0) return null;

  const max = Math.max(...rows.map((r) => Math.max(r.paid, r.share)), 1);

  return (
    <div className="surface p-4 sm:p-5 min-w-0 overflow-hidden">
      <div className="flex items-start justify-between gap-3 mb-4">
        <h3 className="text-sm font-semibold text-fg">Paid vs. share</h3>
        <div className="flex items-center gap-3 text-[11px] text-fg-muted shrink-0">
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" aria-hidden />Paid</span>
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-orange-400" aria-hidden />Share</span>
        </div>
      </div>
      <div className="space-y-4">
        {rows.map((r) => {
          const even = Math.abs(r.net) < EPSILON;
          const covering = r.net > 0;
          return (
            <div key={r.uid}>
              <div className="flex items-baseline justify-between gap-2 mb-1.5">
                <span className="text-sm font-medium text-fg truncate">{r.name}</span>
                <span
                  className={`text-xs font-semibold shrink-0 ${
                    even
                      ? 'text-fg-muted'
                      : covering
                        ? 'text-accent'
                        : 'text-owe'
                  }`}
                >
                  {even
                    ? 'Even'
                    : covering
                      ? `Paid ${formatCurrency(r.net, currency)} more`
                      : `Paid ${formatCurrency(-r.net, currency)} less`}
                </span>
              </div>

              <div className="space-y-1">
                <Bar value={r.paid} max={max} color="bg-emerald-500" currency={currency} label="Paid" />
                <Bar value={r.share} max={max} color="bg-orange-400" currency={currency} label="Share" />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Bar({ value, max, color, currency, label }: { value: number; max: number; color: string; currency: string; label: string }) {
  const pct = (value / max) * 100;
  return (
    <div className="flex items-center gap-2" aria-label={`${label} ${formatCurrency(value, currency)}`}>
      <div className="flex-1 h-2 rounded-full bg-surface-muted overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${value > 0 ? Math.max(pct, 1.5) : 0}%` }} />
      </div>
      <span className="w-20 text-right text-[11px] tabular-nums text-fg-muted shrink-0">
        {formatCurrency(value, currency)}
      </span>
    </div>
  );
}
