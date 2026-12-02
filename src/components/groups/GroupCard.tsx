'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { formatCurrency } from '@/lib/utils/currency';
import { formatDateRange } from '@/lib/utils/dateFormat';
import { groupSummary } from '@/lib/utils/balances';
import { tint } from '@/lib/utils/colors';
import { AvatarStack } from '@/components/ui/Avatar';
import type { Expense, Group } from '@/lib/types';
import { routes } from '@/lib/routes';

const GROUP_STYLES: Record<string, { icon: string; color: string; label: string }> = {
  travel: { icon: '✈️', color: '#0891b2', label: 'Trip' },
  household: { icon: '🏠', color: '#d97706', label: 'Household' },
  couple: { icon: '💑', color: '#db2777', label: 'Couple' },
  other: { icon: '📋', color: '#7c3aed', label: 'Group' },
};

export default function GroupCard({ group, expenses, currentUserId }: { group: Group; expenses?: Expense[]; currentUserId?: string }) {
  const memberCount = group.memberIds.length;
  const style = GROUP_STYLES[group.category] || GROUP_STYLES.other;
  // Balances and totals come from the expenses (not stored); undefined while they load
  const summary = useMemo(() => (expenses ? groupSummary(expenses, currentUserId) : null), [expenses, currentUserId]);
  const myNet = summary?.net ?? 0;
  const settled = Math.abs(myNet) < 0.01;
  const names = Object.fromEntries(Object.entries(group.members).map(([id, m]) => [id, m.displayName]));

  const when = group.startDate && group.endDate ? formatDateRange(group.startDate, group.endDate) : style.label;

  return (
    <Link
      href={routes.group(group.id!)}
      className="block surface p-4 hover:bg-surface-hover transition-colors focus-ring"
    >
      <div className="flex items-center gap-3">
        <span
          className="h-11 w-11 shrink-0 rounded-xl flex items-center justify-center text-xl"
          style={{ backgroundColor: tint(style.color, 16) }}
          aria-hidden
        >
          {style.icon}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-fg truncate">{group.name}</h3>
          <p className="text-xs text-fg-muted mt-0.5 truncate">{when}</p>
        </div>
        <span className="shrink-0" title={`${memberCount} ${memberCount === 1 ? 'member' : 'members'}`}>
          <AvatarStack ids={group.memberIds} names={names} memberIds={group.memberIds} max={4} size="xs" />
          <span className="sr-only">{memberCount} {memberCount === 1 ? 'member' : 'members'}</span>
        </span>
      </div>

      <div className="mt-3 pt-3 border-t border-line flex items-baseline justify-between gap-3 text-sm">
        <span className="text-fg-muted truncate">
          {summary ? <><span className="font-semibold text-fg tabular-nums">{formatCurrency(summary.total, group.currency)}</span> spent</> : '…'}
        </span>
        {!summary ? null : settled ? (
          <span className="shrink-0 text-fg-muted">Settled up</span>
        ) : myNet > 0 ? (
          <span className="shrink-0 font-semibold text-positive tabular-nums">You’re owed {formatCurrency(myNet, group.currency)}</span>
        ) : (
          <span className="shrink-0 font-semibold text-owe tabular-nums">You owe {formatCurrency(-myNet, group.currency)}</span>
        )}
      </div>
    </Link>
  );
}
