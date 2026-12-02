'use client';

import { useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import CategoryIcon from '@/components/ui/CategoryIcon';
import { formatCurrency } from '@/lib/utils/currency';
import { formatDateShort } from '@/lib/utils/dateFormat';
import type { Expense, GroupMember } from '@/lib/types';
import { baseAmountOf, shareOf } from '@/lib/utils/expenseMath';
import { routes } from '@/lib/routes';

type SortKey = 'amount' | 'newest' | 'oldest';

const SORTS: { key: SortKey; label: string }[] = [
  { key: 'amount', label: 'Highest' },
  { key: 'newest', label: 'Newest' },
  { key: 'oldest', label: 'Oldest' },
];

const PAGE_SIZE = 10;

/** What a row contributes: the person's share in person view, else the full amount. */
const rowValue = (e: Expense, person?: string) => (person ? shareOf(e, person) : baseAmountOf(e));

interface ReportExpenseListProps {
  /** Expenses already narrowed by the report (person + builder filters), at full amounts. */
  expenses: Expense[];
  members: Record<string, GroupMember>;
  currency: string;
  groupId: string;
  /** When set, rows rank and total by this member's share instead of the full amount. */
  person?: string;
  currentUserId?: string;
  /** Heading on the left of the sort control. */
  title: ReactNode;
}

/**
 * Read-only breakdown of the expenses behind the report: a flat list ranked by what each
 * one contributes. Managing expenses (filters, day groups, split detail) stays on the
 * group page's ExpenseList; here a row simply opens the expense for editing.
 */
export default function ReportExpenseList({ expenses, members, currency, groupId, person, currentUserId, title }: ReportExpenseListProps) {
  const [sort, setSort] = useState<SortKey>('amount');
  const [showAll, setShowAll] = useState(false);

  const value = (e: Expense) => rowValue(e, person);
  const name = (uid: string) => (uid === currentUserId ? 'You' : members[uid]?.displayName || 'Former member');

  const rows = useMemo(() => {
    const firstDate = (e: Expense) => [...e.dates].sort()[0] || '';
    const sorted = [...expenses];
    if (sort === 'amount') {
      sorted.sort((a, b) => rowValue(b, person) - rowValue(a, person));
    } else {
      // Undated expenses sink to the bottom either way
      sorted.sort((a, b) => {
        const da = firstDate(a), db = firstDate(b);
        if (!da) return db ? 1 : 0;
        if (!db) return -1;
        return sort === 'newest' ? db.localeCompare(da) : da.localeCompare(db);
      });
    }
    return sorted;
  }, [expenses, sort, person]);

  const total = rows.reduce((sum, e) => sum + value(e), 0);
  const visible = showAll ? rows : rows.slice(0, PAGE_SIZE);
  const shareLabel = person === currentUserId ? 'your share' : 'their share';

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-2">
        <h2 className="text-sm font-semibold text-fg min-w-0 truncate">{title}</h2>
        <div className="inline-flex rounded-lg bg-surface-muted p-0.5" role="group" aria-label="Sort expenses">
          {SORTS.map((s) => (
            <button
              key={s.key}
              type="button"
              aria-pressed={sort === s.key}
              onClick={() => setSort(s.key)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors focus-ring ${
                sort === s.key ? 'bg-surface text-fg shadow-sm' : 'text-fg-muted hover:text-fg'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {rows.length === 0 && (
        <p className="text-sm text-fg-muted text-center py-6">No expenses match the report’s filters.</p>
      )}
      <ol className="divide-y divide-line">
        {visible.map((e) => {
          const amt = value(e);
          const dates = e.dates;
          const pct = total > 0 ? Math.round((amt / total) * 100) : 0;
          return (
            <li key={e.id}>
              <Link
                href={routes.editExpense(groupId, e.id!, routes.reports(groupId))}
                className="bleed px-2 py-2.5 flex items-center gap-3 rounded-xl hover:bg-surface-hover transition-colors focus-ring"
              >
                <CategoryIcon category={e.category} size="sm" />
                <span className="flex-1 min-w-0">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold text-fg truncate">{e.description}</span>
                    <span className="shrink-0 text-sm font-bold text-fg tabular-nums">{formatCurrency(amt, currency)}</span>
                  </span>
                  <span className="mt-0.5 flex items-baseline justify-between gap-2 text-xs text-fg-muted">
                    {/* The icon already says the category */}
                    <span className="truncate">
                      {name(e.paidBy)} paid
                      {dates.length > 0 && ` · ${formatDateShort(dates)}`}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {person ? `${shareLabel} of ${formatCurrency(baseAmountOf(e), currency)}` : `${pct}%`}
                    </span>
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>

      {rows.length > PAGE_SIZE && (
        <button
          type="button"
          onClick={() => setShowAll(!showAll)}
          className="mt-2 w-full py-2 text-xs font-medium text-accent hover:underline focus-ring rounded-lg"
        >
          {showAll ? 'Show less' : `Show all ${rows.length}`}
        </button>
      )}
    </div>
  );
}
