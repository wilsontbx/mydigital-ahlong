import { describe, expect, it } from 'vitest';
import type { Timestamp } from 'firebase/firestore';
import {
  averageAfter, buildCashWallet, cashNeedingRate, cashRate, cashWalletFor, myCashExpenses, resolveExpenseRate,
  shareCandidates, walletOwner, walletUsers,
} from './cashWallet';
import type { CashEntry, Expense, Group } from '../types';

const ts = (n: number) => ({ toMillis: () => n }) as unknown as Timestamp;
const group = { currency: 'MYR' } as Group;

const topup = (id: string, currency: string, amount: number, cost: number | null, date = '2026-03-01'): CashEntry => ({
  id, type: 'topup', currency, amount, cost: cost === null ? null : { currency: 'MYR', amount: cost }, date, createdAt: ts(1),
});
const cashExpense = (id: string, paidBy: string, currency: string, amount: number, date = '2026-03-02', paymentMethod: Expense['paymentMethod'] = 'cash') =>
  ({ id, paidBy, currency, amount, paymentMethod, dates: [date], createdAt: ts(2), base: null }) as unknown as Expense;

describe('buildCashWallet', () => {
  it('adds top-ups, takes off your cash expenses, ignores card and other people', () => {
    const wallet = buildCashWallet(
      [topup('a', 'THB', 5000, 650), topup('b', 'MYR', 200, null)],
      [cashExpense('e1', 'me', 'THB', 850), cashExpense('e2', 'me', 'THB', 999, '2026-03-02', 'card'), cashExpense('e3', 'you', 'THB', 777), cashExpense('e4', 'me', 'MYR', 45.5)],
      'me', group,
    );
    const thb = wallet.pockets.find((p) => p.currency === 'THB')!;
    const myr = wallet.pockets.find((p) => p.currency === 'MYR')!;
    expect(thb.balance).toBe(4150);
    expect(thb.spent).toBe(850);
    expect(myr.balance).toBe(154.5);
    expect(wallet.pockets[0].currency).toBe('MYR'); // group currency first
  });

  it('averages the rate over top-ups that recorded a cost', () => {
    const wallet = buildCashWallet(
      [topup('a', 'THB', 5000, 650), topup('b', 'THB', 3000, 420), topup('c', 'THB', 1000, null)],
      [], 'me', group,
    );
    expect(wallet.pockets[0].avgRate).toBe(1070 / 8000);
    expect(wallet.pockets[0].costedAmount).toBe(8000);
  });

  it('has no value in the group currency until a cost is recorded', () => {
    const wallet = buildCashWallet([topup('a', 'THB', 1000, null)], [], 'me', group);
    expect(wallet.pockets[0].valueRate).toBeNull();
    expect(wallet.totalInGroupCurrency).toBeNull();
  });
});

describe('cash rate', () => {
  it('is your own average, or none — no guesses', () => {
    expect(cashRate('THB', group, [{ currency: 'THB', avgRate: 0.13 }])).toBe(0.13);
    expect(cashRate('THB', group, [])).toBeNull();
    expect(cashRate('MYR', group, [])).toBe(1);
  });

  it('only your foreign cash expenses follow it', () => {
    const list = [cashExpense('a', 'me', 'THB', 1), cashExpense('b', 'you', 'THB', 1), cashExpense('c', 'me', 'THB', 1, '2026-03-02', 'card'), cashExpense('d', 'me', 'JPY', 1)];
    expect(myCashExpenses(list, 'me', 'THB', group).map((e) => e.id)).toEqual(['a']);
    expect(myCashExpenses(list, 'me', 'MYR', group)).toEqual([]);
  });
});

describe('cashNeedingRate', () => {
  const priced = (e: Expense, rate: number) => ({ ...e, base: { currency: 'MYR', rate, amount: 1, shares: {} } }) as Expense;

  it('lists pending ones while you have no rate', () => {
    const { pockets } = buildCashWallet([topup('a', 'THB', 1000, null)], [], 'me', group);
    const result = cashNeedingRate([cashExpense('p', 'me', 'THB', 100)], pockets, 'me', group);
    expect(result.get('THB')).toMatchObject({ rate: null });
    expect(result.get('THB')!.list.map((e) => e.id)).toEqual(['p']);
  });

  it('lists pending and older-rate ones once you have an average, but not up-to-date ones', () => {
    const { pockets } = buildCashWallet([topup('a', 'THB', 5000, 650)], [], 'me', group); // 0.13
    const expenses = [
      cashExpense('pending', 'me', 'THB', 100),
      priced(cashExpense('old', 'me', 'THB', 100), 0.12),
      priced(cashExpense('current', 'me', 'THB', 100), 0.13),
      cashExpense('someoneElses', 'you', 'THB', 100),
    ];
    const result = cashNeedingRate(expenses, pockets, 'me', group);
    expect(result.get('THB')!.rate).toBe(0.13);
    expect(result.get('THB')!.list.map((e) => e.id)).toEqual(['pending', 'old']);
  });

  it('is empty when everything is up to date', () => {
    const { pockets } = buildCashWallet([topup('a', 'THB', 5000, 650)], [], 'me', group);
    expect(cashNeedingRate([priced(cashExpense('x', 'me', 'THB', 100), 0.13)], pockets, 'me', group).size).toBe(0);
  });
});

describe('resolveExpenseRate', () => {
  const mine = [{ currency: 'THB', avgRate: 0.13 }];
  const base = { groupCurrency: 'MYR', myPockets: mine, existing: null } as const;

  it('uses 1 in the group currency, whatever the payment', () => {
    expect(resolveExpenseRate({ ...base, currency: 'MYR', paymentMethod: 'card', fromMyWallet: false })).toEqual({ rate: 1, source: 'same-currency' });
  });

  it('your own foreign cash uses your average, or is pending without one', () => {
    expect(resolveExpenseRate({ ...base, currency: 'THB', paymentMethod: 'cash', fromMyWallet: true })).toEqual({ rate: 0.13, source: 'your-average' });
    expect(resolveExpenseRate({ ...base, currency: 'JPY', paymentMethod: 'cash', fromMyWallet: true })).toEqual({ rate: null, source: 'pending' });
  });

  it('your own cash follows your current average even when editing an older-rate expense', () => {
    const existing = { currency: 'THB', base: { currency: 'MYR', rate: 0.12, amount: 1, shares: {} } };
    expect(resolveExpenseRate({ ...base, currency: 'THB', paymentMethod: 'cash', fromMyWallet: true, existing })).toEqual({ rate: 0.13, source: 'your-average' });
  });

  it('someone else’s foreign cash is pending (their rate is private) unless editing a saved one', () => {
    expect(resolveExpenseRate({ ...base, currency: 'THB', paymentMethod: 'cash', fromMyWallet: false })).toEqual({ rate: null, source: 'pending' });
    const existing = { currency: 'THB', base: { currency: 'MYR', rate: 0.125, amount: 1, shares: {} } };
    expect(resolveExpenseRate({ ...base, currency: 'THB', paymentMethod: 'cash', fromMyWallet: false, existing })).toEqual({ rate: 0.125, source: 'saved' });
  });

  it('a saved rate only applies while the currency is unchanged', () => {
    const existing = { currency: 'THB', base: { currency: 'MYR', rate: 0.125, amount: 1, shares: {} } };
    expect(resolveExpenseRate({ ...base, currency: 'JPY', paymentMethod: 'card', fromMyWallet: false, existing })).toEqual({ rate: null, source: 'pending' });
  });
});

describe('averageAfter', () => {
  const pocket = { costedAmount: 5000, totalCost: 650 }; // 0.13

  it('adds a costed top-up into the average', () => {
    expect(averageAfter(pocket, 3000, 420, 1)).toBe(1070 / 8000);
    expect(averageAfter(undefined, 5000, 650, 1)).toBe(0.13);
  });

  it('removes one, and returns null when none are left', () => {
    expect(averageAfter({ costedAmount: 8000, totalCost: 1070 }, 3000, 420, -1)).toBe(0.13);
    expect(averageAfter(pocket, 5000, 650, -1)).toBeNull();
  });
});

describe('shared wallets', () => {
  // bob uses alice's wallet; carol and dave have their own
  const shared = { currency: 'MYR', memberIds: ['alice', 'bob', 'carol', 'dave'], cashShares: { bob: 'alice' } } as unknown as Group;

  it('knows whose wallet each person uses, and who is in it', () => {
    expect(walletOwner(shared, 'bob')).toBe('alice');
    expect(walletOwner(shared, 'alice')).toBe('alice');
    expect(walletOwner(group, 'me')).toBe('me'); // no shares at all
    expect(walletUsers(shared, 'alice')).toEqual(['alice', 'bob']);
    expect(walletUsers(shared, 'carol')).toEqual(['carol']);
  });

  it('only offers people who aren’t in a shared wallet already', () => {
    expect(shareCandidates(shared, 'alice')).toEqual(['carol', 'dave']);
    expect(shareCandidates(shared, 'bob')).toEqual(['carol', 'dave']); // adds to alice's wallet
    expect(shareCandidates(shared, 'carol')).toEqual(['dave']); // not alice (sharing) or bob (in one)
  });

  it('counts cash anyone in the wallet paid, at one average rate', () => {
    const expenses = [
      { ...cashExpense('a', 'alice', 'THB', 100), cashWallet: 'alice' },
      { ...cashExpense('b', 'bob', 'THB', 200), cashWallet: 'alice' },
      cashExpense('c', 'carol', 'THB', 400),
    ] as Expense[];
    const wallet = buildCashWallet([topup('t', 'THB', 5000, 650)], expenses, 'alice', shared);
    expect(wallet.pockets[0]).toMatchObject({ currency: 'THB', balance: 4700, spent: 300, avgRate: 0.13 });
    expect(myCashExpenses(expenses, 'alice', 'THB', shared).map((e) => e.id)).toEqual(['a', 'b']);
    expect(cashNeedingRate(expenses, wallet.pockets, 'alice', shared).get('THB')?.list.map((e) => e.id)).toEqual(['a', 'b']);
  });

  it('saves cash against the payer’s wallet, and keeps it there on edits after they leave', () => {
    expect(cashWalletFor(shared, 'bob', 'cash')).toBe('alice');
    expect(cashWalletFor(shared, 'carol', 'cash')).toBe('carol');
    expect(cashWalletFor(shared, 'bob', 'card')).toBeUndefined();
    const old = { paidBy: 'dave', paymentMethod: 'cash' as const, cashWallet: 'alice' };
    expect(cashWalletFor(shared, 'dave', 'cash', old)).toBe('alice'); // dave has left alice's wallet since
    expect(cashWalletFor(shared, 'bob', 'cash', old)).toBe('alice'); // new payer: their current wallet
    expect(cashWalletFor(shared, 'dave', 'cash', { paidBy: 'dave', paymentMethod: 'card' })).toBe('dave');
    expect(cashWalletFor(shared, 'dave', 'cash', { paidBy: 'dave', paymentMethod: 'cash' })).toBe('dave'); // older expense: the payer's
  });
});
