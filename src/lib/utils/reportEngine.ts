import { eachDayOfInterval, format, parseISO, startOfWeek, addDays } from 'date-fns';
import { baseAmountOf, participantsOf } from './expenseMath';
import { categoryStyle, personColor, PAYMENT_STYLES } from './colors';
import type { Expense, Group, GroupMember } from '../types';

export type GroupBy = 'category' | 'paidBy' | 'forWhom' | 'payment' | 'day' | 'week' | 'type';
export type Measure = 'total' | 'count' | 'average';
export type ChartKind = 'bar' | 'hbar' | 'donut' | 'line' | 'table';

export interface ReportFilters {
  search: string;
  from: string; // yyyy-MM-dd or ''
  to: string;
  categories: string[];
  people: string[]; // anyone who paid or shares in the expense
  payments: string[];
  type: 'all' | 'regular' | 'prepaid';
}

export interface ReportConfig {
  groupBy: GroupBy;
  measure: Measure;
  chart: ChartKind;
  filters: ReportFilters;
}

export interface ReportRow {
  key: string;
  label: string;
  value: number;
  total: number;
  count: number;
  color: string;
}

export const EMPTY_FILTERS: ReportFilters = { search: '', from: '', to: '', categories: [], people: [], payments: [], type: 'all' };

export const GROUP_BY_OPTIONS: { value: GroupBy; label: string }[] = [
  { value: 'category', label: 'Category' },
  { value: 'paidBy', label: 'Who paid' },
  { value: 'forWhom', label: 'Who it was for' },
  { value: 'payment', label: 'Payment method' },
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'type', label: 'Regular vs pre-paid' },
];

export const MEASURE_OPTIONS: { value: Measure; label: string }[] = [
  { value: 'total', label: 'Total spent' },
  { value: 'count', label: 'Number of expenses' },
  { value: 'average', label: 'Average expense' },
];

export const isTimeGroup = (g: GroupBy) => g === 'day' || g === 'week';

export const PRESETS: { id: string; name: string; icon: string; config: Omit<ReportConfig, 'filters'> }[] = [
  { id: 'where', name: 'Where it went', icon: '🍩', config: { groupBy: 'category', measure: 'total', chart: 'donut' } },
  { id: 'paid', name: 'Who paid', icon: '💸', config: { groupBy: 'paidBy', measure: 'total', chart: 'hbar' } },
  { id: 'for', name: 'Who it was for', icon: '🙋', config: { groupBy: 'forWhom', measure: 'total', chart: 'hbar' } },
  { id: 'pay', name: 'Payment methods', icon: '💳', config: { groupBy: 'payment', measure: 'total', chart: 'donut' } },
  { id: 'busy', name: 'Busiest days', icon: '🔥', config: { groupBy: 'day', measure: 'count', chart: 'line' } },
];

// Group-currency amount; rate-pending expenses are 0 (they're filtered out before reports anyway)
const amountOf = (e: Expense) => baseAmountOf(e);

export function countActiveFilters(f: ReportFilters): number {
  return (
    (f.search.trim() ? 1 : 0) +
    (f.from || f.to ? 1 : 0) +
    (f.categories.length ? 1 : 0) +
    (f.people.length ? 1 : 0) +
    (f.payments.length ? 1 : 0) +
    (f.type !== 'all' ? 1 : 0)
  );
}

export function filterExpenses(expenses: Expense[], f: ReportFilters): Expense[] {
  const q = f.search.trim().toLowerCase();
  return expenses.filter((e) => {
    if (q && !`${e.description} ${e.category}`.toLowerCase().includes(q)) return false;
    if (f.categories.length && !f.categories.includes(e.category)) return false;
    if (f.payments.length && !f.payments.includes(e.paymentMethod || 'other')) return false;
    // Saved reports from before the restructure may still say 'expense' for regular
    if (f.type !== 'all' && e.type !== ((f.type as string) === 'expense' ? 'regular' : f.type)) return false;
    if (f.people.length) {
      const involved = f.people.some((p) => e.paidBy === p || participantsOf(e.split).includes(p));
      if (!involved) return false;
    }
    if (f.from || f.to) {
      const dates = e.dates;
      if (dates.length === 0) return false;
      const inRange = dates.some((d) => (!f.from || d >= f.from) && (!f.to || d <= f.to));
      if (!inRange) return false;
    }
    return true;
  });
}

interface Ctx {
  members: Record<string, GroupMember>;
  memberIds: string[];
  currentUserId?: string;
  startDate?: string;
  endDate?: string;
}

export function labelFor(groupBy: GroupBy, key: string, ctx: Ctx): string {
  switch (groupBy) {
    case 'paidBy':
    case 'forWhom':
      return key === ctx.currentUserId ? 'You' : ctx.members[key]?.displayName || 'Former member';
    case 'payment':
      return PAYMENT_STYLES[key]?.label || key;
    case 'type':
      return key === 'prepaid' ? 'Pre-paid' : 'Regular';
    case 'day':
      return key === 'none' ? 'No date' : format(parseISO(key), 'd MMM');
    case 'week':
      return key === 'none' ? 'No date' : `Week of ${format(parseISO(key), 'd MMM')}`;
    default:
      return key;
  }
}

function colorFor(groupBy: GroupBy, key: string, ctx: Ctx): string {
  switch (groupBy) {
    case 'category':
      return categoryStyle(key).color;
    case 'paidBy':
    case 'forWhom':
      return personColor(key, ctx.memberIds);
    case 'payment':
      return PAYMENT_STYLES[key]?.color || '#64748b';
    case 'type':
      return key === 'prepaid' ? '#2563eb' : '#059669';
    default:
      return key === 'none' ? '#94a3b8' : 'var(--accent-line)';
  }
}

/** Aggregates filtered expenses into chart rows. */
export function buildRows(expenses: Expense[], groupBy: GroupBy, measure: Measure, ctx: Ctx): ReportRow[] {
  const totals = new Map<string, number>();
  const counts = new Map<string, Set<string>>();
  const add = (key: string, value: number, e: Expense, i: number) => {
    totals.set(key, (totals.get(key) || 0) + value);
    if (!counts.has(key)) counts.set(key, new Set());
    counts.get(key)!.add(e.id || String(i));
  };

  expenses.forEach((e, i) => {
    const amt = amountOf(e);
    switch (groupBy) {
      case 'category': add(e.category || 'Others', amt, e, i); break;
      case 'paidBy': add(e.paidBy, amt, e, i); break;
      case 'payment': add(e.paymentMethod || 'other', amt, e, i); break;
      case 'type': add(e.type, amt, e, i); break;
      case 'forWhom':
        Object.entries(e.base?.shares || {}).forEach(([uid, share]) => share > 0 && add(uid, share, e, i));
        break;
      case 'day':
      case 'week': {
        const dates = e.dates;
        if (dates.length === 0) { add('none', amt, e, i); break; }
        dates.forEach((d) => {
          const key = groupBy === 'day' ? d : format(startOfWeek(parseISO(d), { weekStartsOn: 1 }), 'yyyy-MM-dd');
          add(key, amt / dates.length, e, i);
        });
        break;
      }
    }
  });

  // Fill empty days/weeks so gaps show on time charts
  if (isTimeGroup(groupBy)) {
    const dated = [...totals.keys()].filter((k) => k !== 'none').sort();
    const start = ctx.startDate || dated[0];
    const end = ctx.endDate || dated[dated.length - 1];
    if (start && end && start <= end) {
      const days = eachDayOfInterval({ start: parseISO(start), end: parseISO(end) });
      if (days.length <= 370) {
        if (groupBy === 'day') {
          days.forEach((d) => { const k = format(d, 'yyyy-MM-dd'); if (!totals.has(k)) totals.set(k, 0); });
        } else {
          let w = startOfWeek(parseISO(start), { weekStartsOn: 1 });
          while (w <= parseISO(end)) {
            const k = format(w, 'yyyy-MM-dd');
            if (!totals.has(k)) totals.set(k, 0);
            w = addDays(w, 7);
          }
        }
      }
    }
  }

  const rows: ReportRow[] = [...totals.entries()].map(([key, total]) => {
    const count = counts.get(key)?.size || 0;
    const value = measure === 'total' ? total : measure === 'count' ? count : count ? total / count : 0;
    return {
      key,
      label: labelFor(groupBy, key, ctx),
      value: Math.round(value * 100) / 100,
      total: Math.round(total * 100) / 100,
      count,
      color: colorFor(groupBy, key, ctx),
    };
  });

  if (isTimeGroup(groupBy)) {
    return rows.sort((a, b) => (a.key === 'none' ? 1 : b.key === 'none' ? -1 : a.key.localeCompare(b.key)));
  }
  return rows.sort((a, b) => b.value - a.value);
}

/** Applying a click on a chart row as a filter ("drill down"). */
export function drillFilter(groupBy: GroupBy, key: string, f: ReportFilters): ReportFilters | null {
  if (key === 'none') return null;
  switch (groupBy) {
    case 'category': return { ...f, categories: [key] };
    case 'paidBy':
    case 'forWhom': return { ...f, people: [key] };
    case 'payment': return { ...f, payments: [key] };
    case 'type': return { ...f, type: key as ReportFilters['type'] };
    case 'day': return { ...f, from: key, to: key };
    case 'week': return { ...f, from: key, to: format(addDays(parseISO(key), 6), 'yyyy-MM-dd') };
  }
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function expensesToCsv(expenses: Expense[], ctx: Ctx, currency: string): string {
  const header = ['Date', 'Description', 'Category', 'Type', 'Paid by', 'Payment method', `Amount (${currency})`, 'Original amount', 'Original currency', 'Split between'];
  const name = (uid: string) => ctx.members[uid]?.displayName || 'Former member';
  const lines = expenses.map((e) => [
    e.dates.join(' '),
    e.description,
    e.category,
    e.type === 'prepaid' ? 'Pre-paid' : 'Regular',
    name(e.paidBy),
    PAYMENT_STYLES[e.paymentMethod || 'other']?.label || '',
    amountOf(e).toFixed(2),
    e.amount.toFixed(2),
    e.currency,
    Object.entries(e.base?.shares || {}).map(([uid, s]) => `${name(uid)} ${s.toFixed(2)}`).join('; '),
  ].map(csvCell).join(','));
  return [header.join(','), ...lines].join('\n');
}

/**
 * Headline numbers for the reports page: totals, averages, the biggest expense and the busiest
 * day. Multi-day expenses are spread evenly over their days; undated ones (e.g. pre-paid) are
 * spread over the whole trip. null when there's nothing to report.
 */
export function reportStats(expenses: Expense[], group: Pick<Group, 'memberIds' | 'startDate' | 'endDate'>) {
  if (expenses.length === 0) return null;

  const totalSpent = expenses.reduce((sum, e) => sum + baseAmountOf(e), 0);
  const prepaidTotal = expenses.filter((e) => e.type === 'prepaid').reduce((sum, e) => sum + baseAmountOf(e), 0);
  const tripTotal = totalSpent - prepaidTotal;
  const memberCount = group.memberIds.length;
  const avgPerPerson = memberCount > 0 ? totalSpent / memberCount : 0;

  const days = group.startDate && group.endDate
    ? Math.max(1, Math.ceil((new Date(group.endDate).getTime() - new Date(group.startDate).getTime()) / 86400000) + 1)
    : null;
  const avgPerDay = days ? totalSpent / days : null;

  const topExpense = expenses.reduce((max, e) => {
    const amt = baseAmountOf(e);
    return amt > (max.amount || 0) ? { description: e.description, amount: amt } : max;
  }, { description: '', amount: 0 });

  const dailyTotals: Record<string, number> = {};
  let undatedTotal = 0;
  expenses.forEach((e) => {
    const expDates = e.dates;
    const amt = baseAmountOf(e);
    if (expDates.length === 0) {
      undatedTotal += amt;
      return;
    }
    const perDay = amt / expDates.length;
    expDates.forEach((key) => {
      dailyTotals[key] = (dailyTotals[key] || 0) + perDay;
    });
  });
  if (undatedTotal > 0 && days) {
    const spreadPerDay = undatedTotal / days;
    for (const key of Object.keys(dailyTotals)) {
      dailyTotals[key] += spreadPerDay;
    }
  }
  const topDay = Object.entries(dailyTotals).reduce(
    (max, [day, total]) => (total > max.total ? { day, total } : max),
    { day: '', total: 0 }
  );

  return { totalSpent, prepaidTotal, tripTotal, avgPerPerson, avgPerDay, memberCount, count: expenses.length, topExpense, topDay };
}
