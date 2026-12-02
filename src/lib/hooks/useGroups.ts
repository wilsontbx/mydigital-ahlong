'use client';

import { useMemo } from 'react';
import { collection, query, where } from 'firebase/firestore';
import { db } from '../firebase/config';
import { groupConverter } from '../firebase/converters';
import { useAuth } from '../contexts/AuthContext';
import { useLiveQuery } from './useLive';
import type { Group } from '../types';

const NO_GROUPS: Group[] = [];
const recentlyUpdatedFirst = (a: Group, b: Group) => (b.updatedAt?.seconds || 0) - (a.updatedAt?.seconds || 0);

/** The groups you're in, live, most recently updated first. */
export function useGroups() {
  const { user } = useAuth();
  const uid = user?.uid;
  const q = useMemo(
    () => (uid ? query(collection(db, 'groups').withConverter(groupConverter), where('memberIds', 'array-contains', uid)) : null),
    [uid]
  );
  const { data, loading, error } = useLiveQuery(q);
  const groups = useMemo(() => (data ? [...data].sort(recentlyUpdatedFirst) : NO_GROUPS), [data]);
  return { groups, loading, error };
}
