import { collection, deleteDoc, doc, serverTimestamp, setDoc, type WithFieldValue } from 'firebase/firestore';
import { db } from '../firebase/config';
import { cashEntryConverter } from '../firebase/converters';
import type { CashEntry } from '../types';

export type CashEntryInput = Omit<CashEntry, 'id' | 'createdAt'>;

/** A wallet's cash entries: groups/{groupId}/members/{owner}/cashEntries (private to whoever uses it). */
export const cashEntriesOf = (groupId: string, walletId: string) =>
  collection(db, 'groups', groupId, 'members', walletId, 'cashEntries').withConverter(cashEntryConverter);

export async function addCashEntry(groupId: string, walletId: string, entry: CashEntryInput): Promise<string> {
  const ref = doc(cashEntriesOf(groupId, walletId));
  await setDoc(ref, { ...entry, createdAt: serverTimestamp() } as WithFieldValue<CashEntry>);
  return ref.id;
}

export async function deleteCashEntry(groupId: string, walletId: string, entryId: string): Promise<void> {
  await deleteDoc(doc(db, 'groups', groupId, 'members', walletId, 'cashEntries', entryId));
}
