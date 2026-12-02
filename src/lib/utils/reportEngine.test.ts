import { describe, expect, it } from 'vitest';
import { reportStats } from './reportEngine';
import type { Expense } from '../types';

const exp = (amount: number | null, extra: Partial<Expense> = {}) =>
  ({ description: 'x', type: 'regular', dates: [], base: amount === null ? null : { currency: 'MYR', rate: 1, amount, shares: {} }, ...extra }) as Expense;
const group = { memberIds: ['a', 'b'], startDate: '2026-03-01', endDate: '2026-03-03' };

describe('reportStats', () => {
  it('is null when there is nothing to report', () => {
    expect(reportStats([], group)).toBeNull();
  });

  it('totals, splits pre-paid from trip spending, and averages per person and per day', () => {
    const s = reportStats([exp(300, { type: 'prepaid' }), exp(90, { dates: ['2026-03-01'] })], group)!;
    expect(s).toMatchObject({ totalSpent: 390, prepaidTotal: 300, tripTotal: 90, avgPerPerson: 195, avgPerDay: 130, count: 2, memberCount: 2 });
  });

  it('finds the biggest expense and the busiest day, spreading multi-day and undated costs', () => {
    const s = reportStats([
      exp(120, { description: 'Hotel', dates: ['2026-03-01', '2026-03-02'] }), // 60 a day
      exp(50, { description: 'Dinner', dates: ['2026-03-02'] }),
      exp(30, { description: 'Insurance', type: 'prepaid' }), // undated: 10 a day over 3 days
    ], group)!;
    expect(s.topExpense).toEqual({ description: 'Hotel', amount: 120 });
    expect(s.topDay).toEqual({ day: '2026-03-02', total: 120 }); // 60 + 50 + 10
  });

  it('leaves rate-pending expenses out of the totals', () => {
    expect(reportStats([exp(100), exp(null)], group)!.totalSpent).toBe(100);
  });
});
