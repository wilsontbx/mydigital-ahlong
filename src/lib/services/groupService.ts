import {
  arrayUnion,
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentReference,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import type { Group } from '../types';

function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

export async function createGroup(
  name: string,
  description: string,
  category: Group['category'],
  currency: string,
  startDate: string,
  endDate: string,
  creator: { uid: string; displayName: string }
): Promise<string> {
  const groupRef = doc(collection(db, 'groups'));
  const inviteCode = generateInviteCode();

  const batch = writeBatch(db);
  batch.set(groupRef, {
    name,
    description,
    category,
    currency,
    ...(startDate && { startDate }),
    ...(endDate && { endDate }),
    createdBy: creator.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    memberIds: [creator.uid],
    members: {
      [creator.uid]: { displayName: creator.displayName, status: 'active', joinedAt: serverTimestamp() },
    },
    inviteCode,
  });
  // Invites are create-only in the rules, so a clashing code fails instead of overwriting another group's
  batch.set(doc(db, 'invites', inviteCode), {
    groupId: groupRef.id,
    createdBy: creator.uid,
    createdAt: serverTimestamp(),
  });
  await batch.commit();

  return groupRef.id;
}

/**
 * Your name inside every group you're in — each group keeps its own copy, so friends see the
 * new name on expenses and balances. Groups you've left keep the old one (you can't edit those).
 */
export async function renameInGroups(uid: string, displayName: string): Promise<void> {
  const snap = await getDocs(query(collection(db, 'groups'), where('memberIds', 'array-contains', uid)));
  if (snap.empty) return;
  const batch = writeBatch(db);
  snap.docs.forEach((d) => batch.update(d.ref, { [`members.${uid}.displayName`]: displayName }));
  await batch.commit();
}

export async function joinGroupByCode(code: string, user: { uid: string; displayName: string }): Promise<string> {
  const joinCode = code.toUpperCase();
  const inviteDoc = await getDoc(doc(db, 'invites', joinCode));
  if (!inviteDoc.exists()) {
    throw new Error('Invalid invite code');
  }

  const { groupId } = inviteDoc.data();
  const groupRef = doc(db, 'groups', groupId);

  // Non-members can't read a group (firestore.rules), so a read that succeeds and lists you
  // means you're already in. A denied read just means you haven't joined yet.
  try {
    const groupSnap = await getDoc(groupRef);
    if (groupSnap.exists() && (groupSnap.data().memberIds || []).includes(user.uid)) {
      throw new Error('You are already a member of this group');
    }
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('You are already')) throw err;
    if ((err as { code?: string }).code !== 'permission-denied') throw err;
  }

  await updateDoc(groupRef, {
    memberIds: arrayUnion(user.uid),
    // joinCode proves you were given the invite: the rules only let you add yourself when it
    // matches the group's inviteCode. Rejoining after leaving overwrites the 'left' entry.
    [`members.${user.uid}`]: { displayName: user.displayName, status: 'active', joinedAt: serverTimestamp(), joinCode },
    updatedAt: serverTimestamp(),
  });

  return groupId;
}

export async function updateGroup(
  groupId: string,
  data: { name?: string; description?: string; startDate?: string; endDate?: string }
): Promise<void> {
  // Cleared dates are removed rather than written as undefined (which Firestore rejects)
  const fields = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v === undefined || v === '' ? deleteField() : v]));
  await updateDoc(doc(db, 'groups', groupId), { ...fields, updatedAt: serverTimestamp() });
}

async function deleteAll(refs: DocumentReference[]) {
  for (let i = 0; i < refs.length; i += 450) {
    const batch = writeBatch(db);
    refs.slice(i, i + 450).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }
}

/**
 * Owner only. Deletes the expenses, your own cash entries, the invite and the group.
 * Other members' cash entries are private (you can't read them, so can't delete them) — they
 * stay behind, unreadable once the group is gone. Removing those would need a Cloud Function.
 */
export async function deleteGroup(groupId: string, ownerId: string): Promise<void> {
  const groupSnap = await getDoc(doc(db, 'groups', groupId));
  if (!groupSnap.exists()) return;

  const expenses = await getDocs(collection(db, 'groups', groupId, 'expenses'));
  const myCash = await getDocs(collection(db, 'groups', groupId, 'members', ownerId, 'cashEntries'));
  await deleteAll([...expenses.docs, ...myCash.docs].map((d) => d.ref));

  const batch = writeBatch(db);
  const { inviteCode } = groupSnap.data();
  if (inviteCode) batch.delete(doc(db, 'invites', inviteCode));
  batch.delete(doc(db, 'groups', groupId));
  await batch.commit();
}

/** Shares the cash wallet you use (yours, or the one shared with you) with another member. */
export async function shareCashWallet(groupId: string, memberId: string, walletOwnerId: string): Promise<void> {
  await updateDoc(doc(db, 'groups', groupId), { [`cashShares.${memberId}`]: walletOwnerId, updatedAt: serverTimestamp() });
}

/** Takes someone off a shared cash wallet (or yourself, to leave) — they're back to their own. */
export async function unshareCashWallet(groupId: string, memberId: string): Promise<void> {
  await updateDoc(doc(db, 'groups', groupId), { [`cashShares.${memberId}`]: deleteField(), updatedAt: serverTimestamp() });
}
