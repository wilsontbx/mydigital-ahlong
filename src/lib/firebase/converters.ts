import type { DocumentData, FirestoreDataConverter, QueryDocumentSnapshot, SnapshotOptions, WithFieldValue } from 'firebase/firestore';
import { toMajor, toMinor } from '../utils/money';
import type { CashEntry, Expense, ExpenseBase, ExpenseSplit, Group, GroupMember } from '../types';

/*
 * The only place that knows Firestore stores money as whole minor units. Everything above this
 * layer works in decimal amounts. Note: updateDoc() skips converters — use the encode* helpers
 * for partial updates.
 */

const mapValues = (o: Record<string, number>, fn: (v: number) => number) =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, fn(v)]));

function encodeSplit(split: ExpenseSplit, currency: string): DocumentData {
  return split.type === 'exact'
    ? { type: 'exact', amounts: mapValues(split.amounts, (v) => toMinor(v, currency)) }
    : split;
}

function decodeSplit(data: DocumentData, currency: string): ExpenseSplit {
  if (data?.type === 'exact') return { type: 'exact', amounts: mapValues(data.amounts || {}, (v) => toMajor(v, currency)) };
  if (data?.type === 'percent') return { type: 'percent', basisPoints: data.basisPoints || {} };
  return { type: 'equal', participants: data?.participants || [] };
}

export function encodeBase(base: ExpenseBase | null): DocumentData | null {
  if (!base) return null;
  return {
    currency: base.currency,
    rate: base.rate,
    amount: toMinor(base.amount, base.currency),
    shares: mapValues(base.shares, (v) => toMinor(v, base.currency)),
  };
}

function decodeBase(data: DocumentData | null | undefined): ExpenseBase | null {
  if (!data) return null;
  return {
    currency: data.currency,
    rate: data.rate,
    amount: toMajor(data.amount, data.currency),
    shares: mapValues(data.shares || {}, (v) => toMajor(v, data.currency)),
  };
}

export const expenseConverter: FirestoreDataConverter<Expense, DocumentData> = {
  toFirestore(e: WithFieldValue<Expense>): DocumentData {
    const expense = e as Expense;
    return {
      description: expense.description,
      category: expense.category,
      type: expense.type,
      paymentMethod: expense.paymentMethod,
      dates: expense.dates,
      paidBy: expense.paidBy,
      createdBy: expense.createdBy,
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
      currency: expense.currency,
      amount: toMinor(expense.amount, expense.currency),
      split: encodeSplit(expense.split, expense.currency),
      base: encodeBase(expense.base),
      ...(expense.paymentMethod === 'cash' && expense.cashWallet ? { cashWallet: expense.cashWallet } : {}),
    };
  },
  fromFirestore(snapshot: QueryDocumentSnapshot, options?: SnapshotOptions): Expense {
    const d = snapshot.data(options);
    return {
      id: snapshot.id,
      description: d.description || '',
      category: d.category || 'Others',
      type: d.type === 'prepaid' ? 'prepaid' : 'regular',
      paymentMethod: d.paymentMethod || 'other',
      dates: d.dates || [],
      paidBy: d.paidBy,
      createdBy: d.createdBy,
      createdAt: d.createdAt,
      updatedAt: d.updatedAt,
      currency: d.currency,
      amount: toMajor(d.amount || 0, d.currency),
      split: decodeSplit(d.split, d.currency),
      base: decodeBase(d.base),
      cashWallet: d.cashWallet || undefined,
    };
  },
};

export const groupConverter: FirestoreDataConverter<Group, DocumentData> = {
  toFirestore(g: WithFieldValue<Group>): DocumentData {
    const { id: _id, ...rest } = g as Group; // eslint-disable-line @typescript-eslint/no-unused-vars
    return rest;
  },
  fromFirestore(snapshot: QueryDocumentSnapshot, options?: SnapshotOptions): Group {
    const d = snapshot.data(options);
    const members: Record<string, GroupMember> = Object.fromEntries(
      Object.entries((d.members || {}) as Record<string, Partial<GroupMember>>).map(([uid, m]) => [
        uid,
        { ...m, displayName: m.displayName || 'Member', status: m.status === 'left' ? 'left' : 'active' } as GroupMember,
      ])
    );
    return {
      id: snapshot.id,
      name: d.name,
      description: d.description || '',
      category: d.category || 'other',
      currency: d.currency,
      startDate: d.startDate || undefined,
      endDate: d.endDate || undefined,
      createdBy: d.createdBy,
      createdAt: d.createdAt,
      updatedAt: d.updatedAt,
      memberIds: d.memberIds || [],
      members,
      inviteCode: d.inviteCode,
      cashShares: d.cashShares || {},
    };
  },
};

export const cashEntryConverter: FirestoreDataConverter<CashEntry, DocumentData> = {
  toFirestore(c: WithFieldValue<CashEntry>): DocumentData {
    const entry = c as CashEntry;
    return {
      type: entry.type,
      currency: entry.currency,
      amount: toMinor(entry.amount, entry.currency),
      cost: entry.cost ? { currency: entry.cost.currency, amount: toMinor(entry.cost.amount, entry.cost.currency) } : null,
      ...(entry.note ? { note: entry.note } : {}),
      date: entry.date,
      ...(entry.by ? { by: entry.by } : {}),
      createdAt: c.createdAt,
    };
  },
  fromFirestore(snapshot: QueryDocumentSnapshot, options?: SnapshotOptions): CashEntry {
    const d = snapshot.data(options);
    return {
      id: snapshot.id,
      type: d.type === 'adjust' ? 'adjust' : 'topup',
      currency: d.currency,
      amount: toMajor(d.amount || 0, d.currency),
      cost: d.cost ? { currency: d.cost.currency, amount: toMajor(d.cost.amount, d.cost.currency) } : null,
      note: d.note || undefined,
      date: d.date,
      by: d.by || undefined,
      createdAt: d.createdAt,
    };
  },
};
