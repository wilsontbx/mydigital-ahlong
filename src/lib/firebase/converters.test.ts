import { describe, expect, it } from 'vitest';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { cashEntryConverter, expenseConverter, groupConverter } from './converters';
import { priceExpense } from '../utils/expenseMath';
import type { CashEntry, Expense, ExpenseSplit } from '../types';

const snap = (data: DocumentData) => ({ id: 'x', data: () => data }) as unknown as QueryDocumentSnapshot;
const equal2: ExpenseSplit = { type: 'equal', participants: ['a', 'b'] };

const expense = (over: Partial<Expense>): Expense => ({
  description: 'x', category: 'Others', type: 'regular', paymentMethod: 'cash', dates: ['2026-03-01'],
  paidBy: 'a', createdBy: 'a', createdAt: null!, updatedAt: null!,
  currency: 'MYR', amount: 1, split: equal2, base: null, ...over,
});

const roundTrip = (e: Expense) => {
  const stored = expenseConverter.toFirestore(e);
  return { stored, back: expenseConverter.fromFirestore(snap(stored)) };
};

describe('expenseConverter', () => {
  it('stores ¥920 in an SGD group as yen and cents, and reads it back exactly', () => {
    const base = priceExpense({ amount: 920, currency: 'JPY', split: equal2 }, 'SGD', 0.0101);
    const { stored, back } = roundTrip(expense({ currency: 'JPY', amount: 920, base }));
    expect(stored.amount).toBe(920);
    expect(stored.base).toMatchObject({ currency: 'SGD', amount: 929, shares: { a: 465, b: 464 } });
    expect(back.amount).toBe(920);
    expect(back.base).toMatchObject({ amount: 9.29, shares: { a: 4.65, b: 4.64 } });
  });

  it('stores S$9.30 as 930', () => {
    const { stored, back } = roundTrip(expense({ currency: 'SGD', amount: 9.3 }));
    expect(stored.amount).toBe(930);
    expect(back.amount).toBe(9.3);
  });

  it('keeps exact splits in the expense’s own currency and pending as null', () => {
    const { stored, back } = roundTrip(expense({ currency: 'JPY', amount: 1000, split: { type: 'exact', amounts: { a: 700, b: 300 } } }));
    expect(stored.split).toEqual({ type: 'exact', amounts: { a: 700, b: 300 } });
    expect(stored.base).toBeNull();
    expect(back.split).toEqual({ type: 'exact', amounts: { a: 700, b: 300 } });
    expect(back.base).toBeNull();
  });

  it('fills defaults for missing fields when reading', () => {
    const e = expenseConverter.fromFirestore(snap({ currency: 'MYR', amount: 500, paidBy: 'a' }));
    expect(e).toMatchObject({ amount: 5, type: 'regular', paymentMethod: 'other', dates: [], base: null, split: { type: 'equal', participants: [] } });
  });
});

describe('cashEntryConverter', () => {
  it('stores the amount and cost in their own currencies', () => {
    const entry = { type: 'topup', currency: 'JPY', amount: 10000, cost: { currency: 'SGD', amount: 101.5 }, date: '2026-03-01', createdAt: null! } as CashEntry;
    const stored = cashEntryConverter.toFirestore(entry);
    expect(stored).toMatchObject({ amount: 10000, cost: { currency: 'SGD', amount: 10150 } });
    expect(cashEntryConverter.fromFirestore(snap(stored))).toMatchObject({ amount: 10000, cost: { currency: 'SGD', amount: 101.5 } });
  });
});

describe('groupConverter', () => {
  it('defaults members to active and keeps people who left', () => {
    const g = groupConverter.fromFirestore(snap({
      name: 'Trip', currency: 'MYR', memberIds: ['a'],
      members: { a: { displayName: 'Ali' }, b: { displayName: 'Mei', status: 'left' } },
    }));
    expect(g.members).toEqual({ a: { displayName: 'Ali', status: 'active' }, b: { displayName: 'Mei', status: 'left' } });
  });
});
