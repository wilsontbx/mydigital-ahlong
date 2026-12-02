import { describe, expect, it } from 'vitest';
import { computeBalances, participantsOf, priceExpense, sharesInOwnCurrency, splitAmount, totalSpent } from './expenseMath';
import type { Expense, ExpenseSplit } from '../types';

const sum = (o: Record<string, number>) => Math.round(Object.values(o).reduce((a, b) => a + b, 0) * 100) / 100;
const equal = (...participants: string[]): ExpenseSplit => ({ type: 'equal', participants });

/** A minimal expense for balance tests. */
const exp = (paidBy: string, base: Expense['base'], extra: Partial<Expense> = {}) =>
  ({ paidBy, base, amount: 1, currency: 'MYR', split: equal(paidBy), ...extra }) as Expense;

describe('priceExpense', () => {
  it('same currency: rate 1, shares add up to the total', () => {
    const base = priceExpense({ amount: 110.5, currency: 'MYR', split: equal('a', 'b', 'c') }, 'MYR', null)!;
    expect(base.rate).toBe(1);
    expect(base.amount).toBe(110.5);
    expect(sum(base.shares)).toBe(110.5);
  });

  it('foreign currency without a rate stays pending (null)', () => {
    expect(priceExpense({ amount: 850, currency: 'THB', split: equal('a') }, 'MYR', null)).toBeNull();
  });

  it('converts at the rate and splits exactly in the group currency', () => {
    const base = priceExpense({ amount: 850, currency: 'THB', split: equal('a', 'b', 'c') }, 'MYR', 0.13375)!;
    expect(base.amount).toBe(113.69);
    expect(sum(base.shares)).toBe(113.69);
  });

  it('exact and percent splits keep their proportions', () => {
    const exact = priceExpense({ amount: 600, currency: 'THB', split: { type: 'exact', amounts: { a: 400, b: 200 } } }, 'MYR', 0.13)!;
    expect(exact.shares).toEqual({ a: 52, b: 26 });
    const pct = priceExpense({ amount: 100, currency: 'MYR', split: { type: 'percent', basisPoints: { a: 3333, b: 3333, c: 3334 } } }, 'MYR', null)!;
    expect(sum(pct.shares)).toBe(100);
  });

  it('re-pricing is lossless: same rate, same shares, whatever happened before', () => {
    const split: ExpenseSplit = { type: 'exact', amounts: { a: 400, b: 200 } };
    const first = priceExpense({ amount: 600, currency: 'THB', split }, 'MYR', 0.13)!;
    priceExpense({ amount: 600, currency: 'THB', split }, 'MYR', 0.2);
    expect(priceExpense({ amount: 600, currency: 'THB', split }, 'MYR', 0.13)!.shares).toEqual(first.shares);
  });

  it('a yen expense in an SGD group uses yen and cents correctly', () => {
    const base = priceExpense({ amount: 920, currency: 'JPY', split: equal('a', 'b') }, 'SGD', 0.0101)!;
    expect(base.amount).toBe(9.29);
    expect(base.shares).toEqual({ a: 4.65, b: 4.64 });
  });
});

describe('splits', () => {
  it('participants of an exact split skip zero amounts', () => {
    expect(participantsOf({ type: 'exact', amounts: { a: 10, b: 0 } })).toEqual(['a']);
  });

  it('splits in the expense’s own currency (shown while pending)', () => {
    expect(splitAmount(850, 'THB', equal('a', 'b', 'c'))).toEqual({ a: 283.34, b: 283.33, c: 283.33 });
    const pending = { amount: 850, currency: 'THB', split: equal('a', 'b'), base: null } as Expense;
    expect(sharesInOwnCurrency(pending)).toEqual({ a: 425, b: 425 });
  });
});

describe('balances and totals', () => {
  const myr = priceExpense({ amount: 110.5, currency: 'MYR', split: equal('a', 'b') }, 'MYR', null);
  const taxi = priceExpense({ amount: 600, currency: 'THB', split: { type: 'exact', amounts: { a: 400, b: 200 } } }, 'MYR', 0.13);

  it('works out who owes whom from the shares', () => {
    // a paid 110.50 split equally (b owes 55.25); b paid the taxi (a owes 52)
    const balances = computeBalances([exp('a', myr), exp('b', taxi)]);
    expect(Math.round(balances.a.b * 100) / 100).toBe(3.25);
    expect(Math.round(balances.b.a * 100) / 100).toBe(-3.25);
  });

  it('leaves rate-pending expenses out of balances and totals', () => {
    expect(computeBalances([exp('a', null)])).toEqual({});
    expect(totalSpent([exp('a', myr), exp('a', null)])).toBe(110.5);
  });
});
