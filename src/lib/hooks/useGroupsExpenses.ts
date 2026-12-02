'use client';

import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase/config';
import { expenseConverter } from '../firebase/converters';
import type { Expense, Group } from '../types';

const MAX_RETRIES = 4;

export interface ActivityItem {
  expense: Expense;
  group: Group;
}

/**
 * All expenses of every group you're in, live — what the dashboard needs to work out each
 * group's balance and total (they aren't stored) and to list recent activity.
 * Every group is watched: a group card without its expenses can't show its balance.
 */
export function useGroupsExpenses(groups: Group[], recentMax = 6) {
  const [byGroup, setByGroup] = useState<Record<string, Expense[]>>({});
  const watched = useMemo(() => groups.filter((g) => g.id), [groups]);
  const key = watched.map((g) => g.id).join(',');

  useEffect(() => {
    let stopped = false;
    const unsubs = new Map<string, () => void>();
    const timers: ReturnType<typeof setTimeout>[] = [];

    const watch = (gid: string, attempt: number) => {
      unsubs.set(gid, onSnapshot(
        collection(db, 'groups', gid, 'expenses').withConverter(expenseConverter),
        (snap) => setByGroup((prev) => ({ ...prev, [gid]: snap.docs.map((d) => d.data()) })),
        (err) => {
          unsubs.delete(gid);
          if (stopped) return;
          // A group you've just created shows here (from the local cache) a moment before the
          // server has it, and until then the rules can't see you're a member. A refused listener
          // never retries by itself, so try again shortly: 1s, 2s, 4s, 8s.
          if (err.code === 'permission-denied' && attempt < MAX_RETRIES) {
            timers.push(setTimeout(() => { if (!stopped) watch(gid, attempt + 1); }, 1000 * 2 ** attempt));
            return;
          }
          console.error('Group expenses listener error:', err);
          // Don't leave the card (and the balance above) loading forever
          setByGroup((prev) => (gid in prev ? prev : { ...prev, [gid]: [] }));
        }
      ));
    };

    watched.forEach((g) => watch(g.id!, 0));
    return () => {
      stopped = true;
      timers.forEach(clearTimeout);
      unsubs.forEach((u) => u());
    };
    // `key` captures the group ids; the group objects themselves change on every snapshot
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const recent = useMemo(() => {
    const groupById = new Map(watched.map((g) => [g.id!, g]));
    const all: ActivityItem[] = [];
    for (const [gid, list] of Object.entries(byGroup)) {
      const group = groupById.get(gid);
      if (group) list.forEach((expense) => all.push({ expense, group }));
    }
    const ts = (e: Expense) => e.createdAt?.seconds ?? Number.MAX_SAFE_INTEGER; // just-added: no server time yet
    return all.sort((a, b) => ts(b.expense) - ts(a.expense)).slice(0, recentMax);
  }, [byGroup, watched, recentMax]);

  const loading = watched.some((g) => !(g.id! in byGroup));
  return { byGroup, recent, loading };
}
