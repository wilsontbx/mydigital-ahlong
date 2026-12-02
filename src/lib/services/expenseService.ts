import {
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  writeBatch,
  type WithFieldValue,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { encodeBase, expenseConverter } from '../firebase/converters';
import { priceExpense } from '../utils/expenseMath';
import type { Expense } from '../types';

/*
 * Balances and totals are calculated from expenses when read, so writing an expense is a single
 * document write — no group-level cache to keep in step.
 */

export type ExpenseInput = Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>;

const expensesOf = (groupId: string) => collection(db, 'groups', groupId, 'expenses').withConverter(expenseConverter);

export async function addExpense(groupId: string, data: ExpenseInput): Promise<string> {
  const ref = doc(expensesOf(groupId));
  await setDoc(ref, { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() } as WithFieldValue<Expense>);
  return ref.id;
}

export async function updateExpense(groupId: string, existing: Expense, data: ExpenseInput): Promise<void> {
  if (!existing.id) throw new Error('Expense has no id');
  await setDoc(doc(expensesOf(groupId), existing.id), {
    ...data,
    createdAt: existing.createdAt,
    updatedAt: serverTimestamp(),
  } as WithFieldValue<Expense>);
}

export async function deleteExpense(groupId: string, expenseId: string): Promise<void> {
  await deleteDoc(doc(db, 'groups', groupId, 'expenses', expenseId));
}

/**
 * Re-price expenses at `rate` (group currency per 1 unit), or back to rate-pending when null.
 * Shares are recalculated from each expense's split definition — nothing is lost by repeating it.
 * Unchanged expenses aren't written. Returns how many changed.
 */
export async function repriceExpenses(groupId: string, groupCurrency: string, expenses: Expense[], rate: number | null): Promise<number> {
  const changes = expenses.filter((e) => {
    if (!e.id) return false;
    if (rate === null) return e.base !== null;
    return e.base === null || Math.abs(e.base.rate - rate) > 1e-12;
  });
  // Batches hold up to 500 writes
  for (let i = 0; i < changes.length; i += 450) {
    const batch = writeBatch(db);
    for (const e of changes.slice(i, i + 450)) {
      batch.update(doc(db, 'groups', groupId, 'expenses', e.id!), {
        base: encodeBase(priceExpense(e, groupCurrency, rate)),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  }
  return changes.length;
}
