'use client';

import { useMemo } from 'react';
import { useCashEntries } from './useCashEntries';
import { buildCashWallet, walletOwner, walletUsers } from '../utils/cashWallet';
import type { Expense, Group } from '../types';

/**
 * The cash wallet you use in a group — your own, or the one someone shared with you: its cash
 * entries plus the cash expenses that came out of it, by currency.
 * `walletId` is the wallet's owner; `users` everyone using it (owner first).
 * `wallet` is null until the group and your account are known.
 */
export function useCashWallet(groupId: string, group: Group | null, expenses: Expense[], userId: string | undefined) {
  const walletId = group && userId ? walletOwner(group, userId) : undefined;
  const { entries, loading, error } = useCashEntries(groupId, walletId);
  const wallet = useMemo(
    () => (group && walletId ? buildCashWallet(entries, expenses, walletId, group) : null),
    [entries, expenses, walletId, group]
  );
  const users = useMemo(() => (group && walletId ? walletUsers(group, walletId) : []), [group, walletId]);
  return { wallet, walletId, users, loading, error };
}
