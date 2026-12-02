'use client';

import { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { PAYMENT_STYLES } from '@/lib/utils/colors';
import { filterExpenseList, filterOptions, NO_FILTERS, type ExpenseFilters } from '@/lib/utils/expenseList';
import type { Expense, GroupMember } from '@/lib/types';

export const paymentLabel = (m: string) => (PAYMENT_STYLES[m] ? `${PAYMENT_STYLES[m].icon} ${PAYMENT_STYLES[m].label}` : m);

/** Search + filter state for the expense list, the matching expenses, and labels for the UI. */
export function useExpenseFilters(all: Expense[], members: Record<string, GroupMember>, currentUserId?: string) {
  const [filters, setFilters] = useState<ExpenseFilters>(NO_FILTERS);
  const set = (patch: Partial<ExpenseFilters>) => setFilters((f) => ({ ...f, ...patch }));
  /** Tap a chip: select it, or clear it if it's already selected. */
  const toggle = (key: 'category' | 'paidBy' | 'payment' | 'date', value: string) =>
    setFilters((f) => ({ ...f, [key]: f[key] === value ? '' : value }));
  const clear = () => setFilters(NO_FILTERS);

  const payerLabel = (uid: string) => (uid === currentUserId ? 'You' : members[uid]?.displayName || 'Unknown');
  const options = useMemo(() => filterOptions(all, (uid) => members[uid]?.displayName || uid), [all, members]);
  const matching = useMemo(() => filterExpenseList(all, filters, currentUserId), [all, filters, currentUserId]);

  const { category, paidBy, payment, date, onlyMine, search } = filters;
  const count = [category, paidBy, payment, date].filter(Boolean).length + (onlyMine ? 1 : 0);
  const isFiltering = count > 0 || search.trim() !== '';

  // Removable pills for active filters, shown while the panel is closed
  const pills: { key: string; label: string; clear: () => void }[] = [
    ...(onlyMine ? [{ key: 'mine', label: 'Involves me', clear: () => set({ onlyMine: false }) }] : []),
    ...(category ? [{ key: 'cat', label: category, clear: () => set({ category: '' }) }] : []),
    ...(paidBy ? [{ key: 'paid', label: `${payerLabel(paidBy)} paid`, clear: () => set({ paidBy: '' }) }] : []),
    ...(payment ? [{ key: 'pay', label: paymentLabel(payment), clear: () => set({ payment: '' }) }] : []),
    ...(date ? [{ key: 'date', label: format(parseISO(date), 'd MMM'), clear: () => set({ date: '' }) }] : []),
  ];

  return { filters, set, toggle, clear, options, matching, count, isFiltering, pills, payerLabel };
}

export type ExpenseFilterState = ReturnType<typeof useExpenseFilters>;
