import { baseAmountOf, participantsOf, shareOf } from './expenseMath';
import { tripDayLabel } from './dateFormat';
import type { Expense } from '../types';

export interface DayGroup {
  /** yyyy-MM-dd, or 'unknown' for expenses without a date. */
  dateKey: string;
  label: string;
  expenses: Expense[];
  total: number;
}

/**
 * How the expense list is laid out: pre-paid in their own section, everything else grouped by
 * (first) day, plus the summary totals. Rate-pending expenses are listed but not counted — they
 * have no group-currency amount yet. Undated ones always sink to the bottom.
 */
export function groupExpensesByDay(
  expenses: Expense[],
  { currentUserId, sortDir, tripStart, now }: { currentUserId?: string; sortDir: 'asc' | 'desc'; tripStart?: string; now?: Date },
) {
  const byDay = new Map<string, Expense[]>();
  const prepaid: Expense[] = [];
  let totalSpent = 0, prepaidTotal = 0, myTotal = 0, youPaid = 0, pending = 0;

  for (const e of expenses) {
    const amt = baseAmountOf(e);
    if (!e.base) pending++;
    if (e.type === 'prepaid') {
      prepaid.push(e);
      prepaidTotal += amt;
    } else {
      const key = e.dates[0] || 'unknown';
      byDay.set(key, [...(byDay.get(key) ?? []), e]);
    }
    totalSpent += amt;
    if (currentUserId && e.base) {
      myTotal += shareOf(e, currentUserId);
      if (e.paidBy === currentUserId) youPaid += amt;
    }
  }

  const grouped: DayGroup[] = [...byDay.entries()].map(([dateKey, list]) => ({
    dateKey,
    label: dateKey === 'unknown' ? 'No date' : tripDayLabel(dateKey, tripStart, now),
    expenses: list,
    total: list.reduce((sum, e) => sum + baseAmountOf(e), 0),
  }));
  grouped.sort((a, b) => {
    if (a.dateKey === 'unknown') return 1;
    if (b.dateKey === 'unknown') return -1;
    return sortDir === 'desc' ? b.dateKey.localeCompare(a.dateKey) : a.dateKey.localeCompare(b.dateKey);
  });

  // Pre-paid by earliest date; undated ones last
  const firstDate = (e: Expense) => [...e.dates].sort()[0] || '';
  prepaid.sort((a, b) => {
    const da = firstDate(a), db = firstDate(b);
    if (!da) return db ? 1 : 0;
    if (!db) return -1;
    return sortDir === 'desc' ? db.localeCompare(da) : da.localeCompare(db);
  });

  return {
    prepaidExpenses: prepaid,
    grouped,
    summary: { totalSpent, prepaidTotal, myTotal, youPaid, pending, count: expenses.length },
  };
}

export interface ExpenseFilters {
  search: string;
  category: string;
  paidBy: string;
  payment: string;
  /** yyyy-MM-dd */
  date: string;
  /** Only expenses you paid or share in. */
  onlyMine: boolean;
}

export const NO_FILTERS: ExpenseFilters = { search: '', category: '', paidBy: '', payment: '', date: '', onlyMine: false };

/** The expenses matching the list's search and filters (empty fields don't filter). */
export function filterExpenseList(expenses: Expense[], f: ExpenseFilters, currentUserId?: string): Expense[] {
  const q = f.search.trim().toLowerCase();
  return expenses.filter((e) => {
    if (q && !e.description.toLowerCase().includes(q)) return false;
    if (f.category && e.category !== f.category) return false;
    if (f.paidBy && e.paidBy !== f.paidBy) return false;
    if (f.payment && e.paymentMethod !== f.payment) return false;
    if (f.date && !e.dates.includes(f.date)) return false;
    if (f.onlyMine && currentUserId && e.paidBy !== currentUserId && !participantsOf(e.split).includes(currentUserId)) return false;
    return true;
  });
}

/** The filter choices worth showing: only values that occur in these expenses. */
export function filterOptions(expenses: Expense[], nameOf: (uid: string) => string) {
  const categories = new Set<string>(), payers = new Set<string>(), payments = new Set<string>(), dates = new Set<string>();
  for (const e of expenses) {
    if (e.category) categories.add(e.category);
    if (e.paidBy) payers.add(e.paidBy);
    if (e.paymentMethod) payments.add(e.paymentMethod);
    e.dates.forEach((d) => dates.add(d));
  }
  return {
    categories: [...categories].sort(),
    payers: [...payers].sort((a, b) => nameOf(a).localeCompare(nameOf(b))),
    payments: [...payments],
    dates: [...dates].sort((a, b) => b.localeCompare(a)),
  };
}
