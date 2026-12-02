'use client';

import { useMemo } from 'react';
import { collection, doc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { expenseConverter } from '../firebase/converters';
import { useLiveDoc, useLiveQuery } from './useLive';
import type { Expense } from '../types';

const NO_EXPENSES: Expense[] = [];
const newestFirst = (a: Expense, b: Expense) => (b.dates[0] || '').localeCompare(a.dates[0] || '');

/** A group's expenses, live, newest date first. */
export function useExpenses(groupId: string | null) {
  const q = useMemo(
    () => (groupId ? collection(db, 'groups', groupId, 'expenses').withConverter(expenseConverter) : null),
    [groupId]
  );
  const { data, loading, error } = useLiveQuery(q, { includeMetadataChanges: true });
  const expenses = useMemo(() => (data ? [...data].sort(newestFirst) : NO_EXPENSES), [data]);
  return { expenses, loading, error };
}

/** One expense, live (null while loading or if it was deleted). */
export function useExpense(groupId: string, expenseId: string) {
  const ref = useMemo(
    () => doc(db, 'groups', groupId, 'expenses', expenseId).withConverter(expenseConverter),
    [groupId, expenseId]
  );
  const { data: expense, loading, error } = useLiveDoc(ref);
  return { expense, loading, error };
}
