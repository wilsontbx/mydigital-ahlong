/**
 * Security-rule tests, run against the Firestore emulator: `npm run test:rules` (needs Java;
 * runs in GitHub Actions on every push). Uses a demo- project, so it never touches real data.
 *
 * Each test acts as a user via the emulator's mock auth token. Test data is written as 'owner',
 * which skips the rules, in the stored format (minor units, split, base).
 */
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  arrayRemove, arrayUnion, collection, connectFirestoreEmulator, deleteDoc, deleteField, doc, getDoc, getDocs,
  getFirestore, query, serverTimestamp, setDoc, updateDoc, where, writeBatch, type Firestore,
} from 'firebase/firestore';

const PROJECT = 'demo-ahlong';
const HOST = '127.0.0.1';
const PORT = 8080;

const apps: FirebaseApp[] = [];
/** A Firestore client acting as `uid` ('owner' skips the rules; null = signed out). */
function dbAs(uid: string | null): Firestore {
  const app = initializeApp({ projectId: PROJECT, apiKey: 'demo' }, `app-${apps.length}`);
  apps.push(app);
  const db = getFirestore(app);
  connectFirestoreEmulator(db, HOST, PORT, uid === null ? undefined : { mockUserToken: uid === 'owner' ? 'owner' : { user_id: uid, sub: uid } });
  return db;
}

const allowed = async (op: Promise<unknown>) => { await op; };
const denied = (op: Promise<unknown>) => expect(op).rejects.toMatchObject({ code: 'permission-denied' });

const owner = dbAs('owner');
const alice = dbAs('alice'); // group owner
const bob = dbAs('bob'); // member
const carol = dbAs('carol'); // not in the group
const dave = dbAs('dave'); // creates new groups

const GROUP = 'g1';
const CODE = 'ABC123';

function expenseDoc(over: Record<string, unknown> = {}) {
  return {
    description: 'Dinner', category: 'Food & Drinks', type: 'regular', paymentMethod: 'card',
    dates: ['2026-03-01'], paidBy: 'alice', createdBy: 'alice', createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    currency: 'MYR', amount: 11050,
    split: { type: 'equal', participants: ['alice', 'bob'] },
    base: { currency: 'MYR', rate: 1, amount: 11050, shares: { alice: 5525, bob: 5525 } },
    ...over,
  };
}

function groupDoc(createdBy: string, memberIds: string[], inviteCode: string) {
  return {
    name: 'Trip', description: '', category: 'travel', currency: 'MYR',
    createdBy, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    memberIds,
    members: Object.fromEntries(memberIds.map((uid) => [uid, { displayName: uid, status: 'active' }])),
    inviteCode,
  };
}

beforeEach(async () => {
  await fetch(`http://${HOST}:${PORT}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
  const batch = writeBatch(owner);
  batch.set(doc(owner, 'groups', GROUP), groupDoc('alice', ['alice', 'bob'], CODE));
  batch.set(doc(owner, 'invites', CODE), { groupId: GROUP, createdBy: 'alice' });
  batch.set(doc(owner, 'groups', GROUP, 'expenses', 'e1'), expenseDoc());
  batch.set(doc(owner, 'groups', GROUP, 'members', 'alice', 'cashEntries', 'c1'), { type: 'topup', currency: 'THB', amount: 500000, cost: null, date: '2026-03-01' });
  await batch.commit();
});

afterAll(async () => {
  await Promise.all(apps.map((a) => deleteApp(a)));
});

describe('users', () => {
  it('no profile documents are stored, so users/{uid} is closed to everyone', async () => {
    await denied(setDoc(doc(alice, 'users', 'alice'), { displayName: 'Alice' }));
    await denied(getDoc(doc(alice, 'users', 'alice')));
  });
});

describe('invites', () => {
  it('anyone signed in can look up a code, but nobody can list codes', async () => {
    await allowed(getDoc(doc(carol, 'invites', CODE)));
    await denied(getDoc(doc(dbAs(null), 'invites', CODE)));
    await denied(getDocs(collection(carol, 'invites')));
  });

  it('a new group and its invite are created together by the creator', async () => {
    const batch = writeBatch(dave);
    batch.set(doc(dave, 'groups', 'g2'), groupDoc('dave', ['dave'], 'NEW222'));
    batch.set(doc(dave, 'invites', 'NEW222'), { groupId: 'g2', createdBy: 'dave' });
    await allowed(batch.commit());
  });

  it('a new code can’t overwrite another group’s invite', async () => {
    const batch = writeBatch(dave);
    batch.set(doc(dave, 'groups', 'g2'), groupDoc('dave', ['dave'], CODE));
    batch.set(doc(dave, 'invites', CODE), { groupId: 'g2', createdBy: 'dave' });
    await denied(batch.commit());
  });

  it('you can’t create an invite pointing at someone else’s group', async () => {
    await denied(setDoc(doc(carol, 'invites', 'ZZZ999'), { groupId: GROUP, createdBy: 'carol' }));
  });
});

describe('groups', () => {
  it('members can read the group; others can’t', async () => {
    await allowed(getDoc(doc(bob, 'groups', GROUP)));
    await denied(getDoc(doc(carol, 'groups', GROUP)));
  });

  it('you can list your own groups, not someone else’s', async () => {
    await allowed(getDocs(query(collection(alice, 'groups'), where('memberIds', 'array-contains', 'alice'))));
    await denied(getDocs(query(collection(carol, 'groups'), where('memberIds', 'array-contains', 'alice'))));
  });

  it('a new group can only start with you as its member', async () => {
    await allowed(setDoc(doc(dave, 'groups', 'g3'), groupDoc('dave', ['dave'], 'G3G3G3')));
    await denied(setDoc(doc(dave, 'groups', 'g4'), groupDoc('dave', ['dave', 'carol'], 'G4G4G4')));
    await denied(setDoc(doc(dave, 'groups', 'g5'), groupDoc('carol', ['dave'], 'G5G5G5')));
  });

  it('members can edit the details, but not membership or the invite code', async () => {
    await allowed(updateDoc(doc(bob, 'groups', GROUP), { name: 'Bangkok', updatedAt: serverTimestamp() }));
    await denied(updateDoc(doc(bob, 'groups', GROUP), { inviteCode: 'XXX999' }));
    await denied(updateDoc(doc(bob, 'groups', GROUP), { memberIds: arrayUnion('carol') }));
  });

  it('members rename only themselves, and change nothing else that way', async () => {
    const rename = (db: Firestore, uid: string, name: unknown, extra: Record<string, unknown> = {}) =>
      updateDoc(doc(db, 'groups', GROUP), { [`members.${uid}.displayName`]: name, ...extra });
    await allowed(rename(bob, 'bob', 'Bobby'));
    await denied(rename(bob, 'alice', 'Not Alice')); // someone else
    await denied(rename(carol, 'carol', 'Carol')); // not a member
    await denied(rename(bob, 'bob', '')); // empty
    await denied(rename(bob, 'bob', 'x'.repeat(51))); // too long
    // A real rename (Bobby → Robert) plus something no member may change. (Not the group name:
    // members may edit that anyway, so it wouldn't prove anything.)
    await denied(rename(bob, 'bob', 'Robert', { inviteCode: 'XXX999' }));
    await denied(updateDoc(doc(bob, 'groups', GROUP), { 'members.bob.status': 'left' })); // not the name
  });

  it('you can join only by adding yourself, with the right invite code', async () => {
    const join = (db: Firestore, uid: string, joinCode: string, extra: Record<string, unknown> = {}) =>
      updateDoc(doc(db, 'groups', GROUP), {
        memberIds: arrayUnion(uid),
        [`members.${uid}`]: { displayName: uid, status: 'active', joinCode },
        updatedAt: serverTimestamp(),
        ...extra,
      });
    await denied(join(carol, 'carol', 'WRONG1'));
    await denied(join(carol, 'dave', CODE)); // adding someone else
    await denied(join(carol, 'carol', CODE, { name: 'Mine now' })); // changing more than membership
    await allowed(join(carol, 'carol', CODE));
  });

  it('only the owner removes members, and they stay on as “left”', async () => {
    const remove = (db: Firestore, uid: string) =>
      updateDoc(doc(db, 'groups', GROUP), { memberIds: arrayRemove(uid), [`members.${uid}.status`]: 'left', updatedAt: serverTimestamp() });
    await denied(remove(bob, 'alice'));
    await allowed(remove(alice, 'bob'));
    await denied(getDoc(doc(bob, 'groups', GROUP))); // removed members lose access
  });

  it('only the owner deletes the group', async () => {
    await denied(deleteDoc(doc(bob, 'groups', GROUP)));
    await allowed(deleteDoc(doc(alice, 'groups', GROUP)));
  });
});

describe('expenses', () => {
  const ref = (db: Firestore, id = 'e2') => doc(db, 'groups', GROUP, 'expenses', id);

  it('members read and add expenses; others can’t', async () => {
    await allowed(getDoc(ref(bob, 'e1')));
    await denied(getDoc(ref(carol, 'e1')));
    await allowed(setDoc(ref(bob), expenseDoc({ createdBy: 'bob', paidBy: 'bob' })));
    await denied(setDoc(ref(carol), expenseDoc({ createdBy: 'carol', paidBy: 'alice' })));
  });

  it('a rate-pending foreign expense (base null) is valid', async () => {
    await allowed(setDoc(ref(alice), expenseDoc({ currency: 'THB', amount: 85000, paymentMethod: 'cash', base: null })));
  });

  it('rejects bad money data', async () => {
    await denied(setDoc(ref(alice), expenseDoc({ amount: 0 })));
    await denied(setDoc(ref(alice), expenseDoc({ amount: 110.5 }))); // must be whole minor units
    await denied(setDoc(ref(alice), expenseDoc({ base: { currency: 'THB', rate: 1, amount: 11050, shares: {} } }))); // base must be the group currency
    await denied(setDoc(ref(alice), expenseDoc({ type: 'expense' })));
    await denied(setDoc(ref(alice), expenseDoc({ split: { type: 'percentage', basisPoints: {} } })));
  });

  it('you create expenses as yourself, paid by a member', async () => {
    await denied(setDoc(ref(bob), expenseDoc({ createdBy: 'alice', paidBy: 'bob' })));
    await denied(setDoc(ref(bob), expenseDoc({ createdBy: 'bob', paidBy: 'carol' })));
  });

  it('members edit and delete expenses, but can’t change who created them', async () => {
    await allowed(setDoc(ref(bob, 'e1'), expenseDoc({ description: 'Late dinner' })));
    await denied(setDoc(ref(bob, 'e1'), expenseDoc({ createdBy: 'bob' })));
    await denied(deleteDoc(ref(carol, 'e1')));
    await allowed(deleteDoc(ref(bob, 'e1')));
  });
});

describe('cash entries', () => {
  const entries = (db: Firestore, uid: string) => collection(db, 'groups', GROUP, 'members', uid, 'cashEntries');
  const entry = { type: 'topup', currency: 'THB', amount: 300000, cost: { currency: 'MYR', amount: 42000 }, date: '2026-03-02', by: 'alice' };

  it('are private to their owner', async () => {
    await allowed(getDocs(entries(alice, 'alice')));
    await denied(getDocs(entries(bob, 'alice')));
    await denied(getDoc(doc(entries(bob, 'alice'), 'c1')));
  });

  it('you add and delete your own, never someone else’s; entries can’t be edited', async () => {
    await allowed(setDoc(doc(entries(alice, 'alice'), 'c2'), entry));
    await denied(setDoc(doc(entries(bob, 'alice'), 'c3'), entry));
    await denied(updateDoc(doc(entries(alice, 'alice'), 'c1'), { amount: 1 }));
    await denied(deleteDoc(doc(entries(bob, 'alice'), 'c1')));
    await allowed(deleteDoc(doc(entries(alice, 'alice'), 'c1')));
  });

  it('rejects bad entries and non-members', async () => {
    await denied(setDoc(doc(entries(alice, 'alice'), 'c4'), { ...entry, amount: 3000.5 }));
    await denied(setDoc(doc(entries(alice, 'alice'), 'c5'), { ...entry, type: 'gift' }));
    await denied(setDoc(doc(entries(carol, 'carol'), 'c6'), { ...entry, by: 'carol' }));
    await denied(setDoc(doc(entries(alice, 'alice'), 'c7'), { ...entry, by: 'bob' })); // added as yourself
  });
});

describe('shared cash wallets', () => {
  const entries = (db: Firestore, uid: string) => collection(db, 'groups', GROUP, 'members', uid, 'cashEntries');
  const entry = (by: string) => ({ type: 'topup', currency: 'THB', amount: 1000, cost: null, date: '2026-03-02', by });
  const share = (db: Firestore, uid: string, owner: string, extra: Record<string, unknown> = {}) =>
    updateDoc(doc(db, 'groups', GROUP), { [`cashShares.${uid}`]: owner, updatedAt: serverTimestamp(), ...extra });
  const unshare = (db: Firestore, uid: string) =>
    updateDoc(doc(db, 'groups', GROUP), { [`cashShares.${uid}`]: deleteField(), updatedAt: serverTimestamp() });
  const erin = dbAs('erin');

  beforeEach(async () => {
    await setDoc(doc(owner, 'groups', GROUP), groupDoc('alice', ['alice', 'bob', 'carol', 'erin'], CODE));
  });

  it('everyone using a wallet reads, adds to and deletes from it', async () => {
    await denied(getDocs(entries(bob, 'alice')));
    await allowed(share(alice, 'bob', 'alice'));
    await allowed(getDocs(entries(bob, 'alice')));
    await allowed(setDoc(doc(entries(bob, 'alice'), 'b1'), entry('bob')));
    await allowed(deleteDoc(doc(entries(bob, 'alice'), 'c1')));
    await allowed(getDocs(entries(alice, 'alice')));
    await denied(getDocs(entries(carol, 'alice'))); // not shared with carol
  });

  it('while you use someone’s wallet, your own is closed', async () => {
    await allowed(share(alice, 'bob', 'alice'));
    await denied(setDoc(doc(entries(bob, 'bob'), 'b2'), entry('bob')));
    await denied(getDocs(entries(bob, 'bob')));
  });

  it('you share the wallet you use, with one member who isn’t in a shared wallet', async () => {
    await denied(share(alice, 'bob', 'carol')); // only the wallet you use
    await denied(share(alice, 'dave', 'alice')); // not a member
    await denied(share(alice, 'alice', 'alice'));
    await denied(share(alice, 'bob', 'alice', { name: 'Mine now' }));
    await allowed(share(alice, 'bob', 'alice'));
    await allowed(share(bob, 'carol', 'alice')); // bob adds carol to alice's wallet
    await denied(share(erin, 'bob', 'erin')); // bob already uses a wallet
    await denied(share(erin, 'alice', 'erin')); // alice shares hers: no chains
    await denied(share(dbAs('carol'), 'erin', 'carol')); // carol uses alice's, so can't share her own
  });

  it('you can leave, or take someone off the wallet you use — never its owner', async () => {
    await allowed(share(alice, 'bob', 'alice'));
    await allowed(share(alice, 'carol', 'alice'));
    await denied(unshare(erin, 'bob')); // not in that wallet
    await allowed(unshare(bob, 'bob')); // leaves
    await allowed(unshare(alice, 'carol')); // taken off by the owner
    await allowed(share(alice, 'bob', 'alice'));
    await allowed(setDoc(doc(entries(bob, 'alice'), 'b3'), entry('bob')));
    await allowed(unshare(bob, 'bob'));
    await denied(getDocs(entries(bob, 'alice'))); // gone once you leave
    await allowed(setDoc(doc(entries(bob, 'bob'), 'b4'), entry('bob'))); // your own again
  });
});
