import { describe, expect, it } from 'vitest';
import { filterExpenseList, filterOptions, groupExpensesByDay, NO_FILTERS } from './expenseList';
import { tripDayLabel } from './dateFormat';
import type { Expense } from '../types';

const now = new Date(2026, 2, 3); // Tue 3 Mar 2026
const exp = (id: string, amount: number | null, extra: Partial<Expense> = {}) =>
  ({ id, paidBy: 'me', type: 'regular', dates: [], base: amount === null ? null : { currency: 'MYR', rate: 1, amount, shares: { me: amount / 2, you: amount / 2 } }, ...extra }) as Expense;

describe('tripDayLabel', () => {
  it('says Today / Yesterday, with the trip day when on a trip', () => {
    expect(tripDayLabel('2026-03-03', '2026-03-01', now)).toBe('Day 3 · Today');
    expect(tripDayLabel('2026-03-02', undefined, now)).toBe('Yesterday');
    expect(tripDayLabel('2026-02-27', '2026-03-01', now)).toBe('Fri 27 Feb');
    expect(tripDayLabel('2025-12-25', undefined, now)).toBe('Thu, 25 Dec 2025');
  });
});

describe('groupExpensesByDay', () => {
  const list = [
    exp('a', 40, { dates: ['2026-03-01'] }),
    exp('b', 60, { dates: ['2026-03-03'] }),
    exp('c', 20, { dates: ['2026-03-03'], paidBy: 'you' }),
    exp('p', 300, { type: 'prepaid', dates: [] }),
    exp('nodate', 10),
    exp('pending', null, { dates: ['2026-03-03'] }),
  ];

  it('groups by day, newest first, with undated last; pre-paid apart', () => {
    const r = groupExpensesByDay(list, { currentUserId: 'me', sortDir: 'desc', tripStart: '2026-03-01', now });
    expect(r.grouped.map((g) => g.dateKey)).toEqual(['2026-03-03', '2026-03-01', 'unknown']);
    expect(r.grouped[0]).toMatchObject({ label: 'Day 3 · Today', total: 80 }); // pending adds 0
    expect(r.prepaidExpenses.map((e) => e.id)).toEqual(['p']);
  });

  it('oldest first when sorted ascending', () => {
    const r = groupExpensesByDay(list, { sortDir: 'asc', now });
    expect(r.grouped.map((g) => g.dateKey)).toEqual(['2026-03-01', '2026-03-03', 'unknown']);
  });

  it('summarises totals, your share and what you paid; counts pending separately', () => {
    const { summary } = groupExpensesByDay(list, { currentUserId: 'me', sortDir: 'desc', now });
    expect(summary).toEqual({ totalSpent: 430, prepaidTotal: 300, myTotal: 215, youPaid: 410, pending: 1, count: 6 });
  });
});

describe('filterExpenseList', () => {
  const list = [
    exp('a', 40, { description: 'Grab to hotel', category: 'Transport', paidBy: 'me', paymentMethod: 'card', dates: ['2026-03-01'], split: { type: 'equal', participants: ['me', 'you'] } }),
    exp('b', 60, { description: 'Dinner', category: 'Food & Drinks', paidBy: 'you', paymentMethod: 'cash', dates: ['2026-03-02'], split: { type: 'equal', participants: ['you'] } }),
    exp('c', 20, { description: 'Hotel deposit', category: 'Accommodation', paidBy: 'you', paymentMethod: 'card', dates: ['2026-03-02'], split: { type: 'equal', participants: ['me', 'you'] } }),
  ];
  const ids = (f: Partial<typeof NO_FILTERS>, me?: string) => filterExpenseList(list, { ...NO_FILTERS, ...f }, me).map((e) => e.id);

  it('no filters: everything', () => {
    expect(ids({})).toEqual(['a', 'b', 'c']);
  });

  it('search matches the description, ignoring case and spaces around it', () => {
    expect(ids({ search: '  HOTEL ' })).toEqual(['a', 'c']);
  });

  it('filters combine', () => {
    expect(ids({ paidBy: 'you', payment: 'card' })).toEqual(['c']);
    expect(ids({ date: '2026-03-02', category: 'Food & Drinks' })).toEqual(['b']);
  });

  it('“Involves me” keeps what you paid or share in', () => {
    expect(ids({ onlyMine: true }, 'me')).toEqual(['a', 'c']);
  });
});

describe('filterOptions', () => {
  it('only offers values that occur, sorted', () => {
    const list = [
      exp('a', 1, { category: 'Transport', paidBy: 'you', paymentMethod: 'card', dates: ['2026-03-01'] }),
      exp('b', 1, { category: 'Food & Drinks', paidBy: 'me', paymentMethod: 'cash', dates: ['2026-03-02', '2026-03-03'] }),
    ];
    const names: Record<string, string> = { me: 'Ali', you: 'Mei' };
    expect(filterOptions(list, (uid) => names[uid])).toEqual({
      categories: ['Food & Drinks', 'Transport'],
      payers: ['me', 'you'],
      payments: ['card', 'cash'],
      dates: ['2026-03-03', '2026-03-02', '2026-03-01'],
    });
  });
});
