'use client';

import { useMemo } from 'react';
import { cashEntriesOf } from '../services/cashService';
import { useLiveQuery } from './useLive';
import type { CashEntry } from '../types';

const NO_ENTRIES: CashEntry[] = [];

/** A wallet’s cash top-ups and adjustments in a group, live (walletId = its owner). */
export function useCashEntries(groupId: string, walletId: string | undefined) {
  const q = useMemo(() => (walletId ? cashEntriesOf(groupId, walletId) : null), [groupId, walletId]);
  // Sharing changes who can read a wallet, and the app sees that before the server has it
  const { data, loading, error } = useLiveQuery(q, { retryDenied: true });
  return {
    entries: data ?? NO_ENTRIES,
    loading,
    error: !error
      ? null
      : error.code === 'permission-denied'
        ? 'You don’t have permission to read cash entries. The Firestore rules need deploying.'
        : 'Couldn’t load your cash. Please try again.',
  };
}
