import { allocate, roundMoney, toMajor, toMinor } from './money';
import type { Expense, ExpenseBase, ExpenseSplit } from '../types';

/** Everyone the expense is split between. */
export function participantsOf(split: ExpenseSplit): string[] {
  switch (split.type) {
    case 'equal': return split.participants;
    case 'exact': return Object.keys(split.amounts).filter((uid) => split.amounts[uid] > 0);
    case 'percent': return Object.keys(split.basisPoints).filter((uid) => split.basisPoints[uid] > 0);
  }
}

/** Relative weights of the split — the same whatever currency it's applied in. */
function weightsOf(split: ExpenseSplit): Record<string, number> {
  switch (split.type) {
    case 'equal': return Object.fromEntries(split.participants.map((uid) => [uid, 1]));
    case 'exact': return split.amounts;
    case 'percent': return split.basisPoints;
  }
}

/** Split `amount` (in `currency`) by the split definition; the parts add up exactly. */
export function splitAmount(amount: number, currency: string, split: ExpenseSplit): Record<string, number> {
  const minor = allocate(toMinor(amount, currency), weightsOf(split));
  return Object.fromEntries(Object.entries(minor).map(([uid, m]) => [uid, toMajor(m, currency)]));
}

/**
 * Convert an expense to the group currency at `rate` (group currency per 1 unit).
 * null rate → null: the expense stays rate-pending.
 */
export function priceExpense(
  expense: Pick<Expense, 'amount' | 'currency' | 'split'>,
  groupCurrency: string,
  rate: number | null,
): ExpenseBase | null {
  const sameCurrency = expense.currency === groupCurrency;
  const r = sameCurrency ? 1 : rate;
  if (r === null || !(r > 0)) return null;
  const amount = roundMoney(expense.amount * r, groupCurrency);
  return { currency: groupCurrency, rate: r, amount, shares: splitAmount(amount, groupCurrency, expense.split) };
}

/** Amount in the group currency — 0 while the rate is pending, so it never counts as spent. */
export const baseAmountOf = (e: Expense) => e.base?.amount ?? 0;

/** A person's share in the group currency (0 while pending). */
export const shareOf = (e: Expense, uid: string) => e.base?.shares[uid] ?? 0;

/** Shares in the expense's own currency — what to show while the rate is pending. */
export const sharesInOwnCurrency = (e: Expense) => splitAmount(e.amount, e.currency, e.split);

export const isPending = (e: Expense) => e.base === null;

export type Balances = Record<string, Record<string, number>>;

/**
 * Pairwise balances from the expenses' shares: balances[payer][uid] = what uid owes payer
 * (and the mirror entry, negative). Pending expenses don't count.
 */
export function computeBalances(expenses: Expense[]): Balances {
  const balances: Balances = {};
  for (const e of expenses) {
    if (!e.base) continue;
    for (const [uid, share] of Object.entries(e.base.shares)) {
      if (uid === e.paidBy || !share) continue;
      (balances[e.paidBy] ||= {})[uid] = (balances[e.paidBy][uid] || 0) + share;
      (balances[uid] ||= {})[e.paidBy] = (balances[uid][e.paidBy] || 0) - share;
    }
  }
  return balances;
}

/** Total spent in the group currency (pending expenses excluded). */
export const totalSpent = (expenses: Expense[]) => expenses.reduce((sum, e) => sum + baseAmountOf(e), 0);
