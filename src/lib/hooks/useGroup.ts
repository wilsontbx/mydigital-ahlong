'use client';

import { useMemo } from 'react';
import { doc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { groupConverter } from '../firebase/converters';
import { useLiveDoc } from './useLive';

/** One group, live (null while loading, if it doesn't exist, or if you're not a member). */
export function useGroup(groupId: string | null) {
  const ref = useMemo(() => (groupId ? doc(db, 'groups', groupId).withConverter(groupConverter) : null), [groupId]);
  const { data: group, loading, error } = useLiveDoc(ref, { includeMetadataChanges: true });
  return { group, loading, error };
}
