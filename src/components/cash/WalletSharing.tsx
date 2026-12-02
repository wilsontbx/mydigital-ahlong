'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import Avatar from '@/components/ui/Avatar';
import Card from '@/components/ui/Card';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import Modal from '@/components/ui/Modal';
import { shareCashWallet, unshareCashWallet } from '@/lib/services/groupService';
import { shareCandidates } from '@/lib/utils/cashWallet';
import type { Group } from '@/lib/types';

interface WalletSharingProps {
  group: Group;
  groupId: string;
  /** You. */
  userId: string;
  /** The wallet's owner. */
  walletId: string;
  /** Everyone using it, owner first. */
  users: string[];
}

/**
 * Who uses this wallet. Anyone in it can share it with another member or take someone off;
 * you can leave one that's shared with you. Its owner can't leave — it's theirs.
 */
export default function WalletSharing({ group, groupId, userId, walletId, users }: WalletSharingProps) {
  const [picking, setPicking] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const candidates = shareCandidates(group, userId);
  const nameOf = (uid: string) => (uid === userId ? 'You' : group.members[uid]?.displayName || 'Former member');
  const ownerName = walletId === userId ? 'your' : `${nameOf(walletId)}’s`;

  const share = async (uid: string) => {
    setBusy(true);
    try {
      await shareCashWallet(groupId, uid, walletId);
      toast.success(`Shared with ${nameOf(uid)}`);
      setPicking(false);
    } catch {
      toast.error('Couldn’t share. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      await unshareCashWallet(groupId, removing);
      toast.success(removing === userId ? 'You left the shared wallet' : `${nameOf(removing)} was taken off`);
      setRemoving(null);
    } catch {
      toast.error('Couldn’t update sharing. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const shareButton = candidates.length > 0 && (
    <button type="button" onClick={() => setPicking(true)} className="text-xs font-semibold text-accent h-8 px-2 -mr-2 rounded-lg hover:bg-accent-soft focus-ring">
      + Share
    </button>
  );

  return (
    <>
      <Card title="Shared with" action={shareButton}>
        {users.length === 1 ? (
          <p className="text-xs text-fg-muted -mt-1">
            Only you use this wallet. Share it with someone you carry cash with: you both add cash and spend from it,
            at one exchange rate.
          </p>
        ) : (
          <ul className="divide-y divide-line -my-2">
            {users.map((uid) => (
              <li key={uid} className="py-2 flex items-center gap-3">
                <Avatar uid={uid} name={group.members[uid]?.displayName || '?'} memberIds={group.memberIds} />
                <span className="flex-1 min-w-0 text-sm font-medium text-fg truncate">
                  {nameOf(uid)}
                  {uid === walletId && <span className="ml-1.5 text-xs font-medium text-fg-muted">Owner</span>}
                </span>
                {uid !== walletId && (
                  <button
                    type="button"
                    onClick={() => setRemoving(uid)}
                    className="shrink-0 text-xs font-semibold h-8 px-3 rounded-lg text-fg-2 bg-surface-muted hover:bg-surface-hover focus-ring"
                  >
                    {uid === userId ? 'Leave' : 'Remove'}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Modal isOpen={picking} onClose={() => setPicking(false)} title={`Share ${ownerName} wallet`}>
        <p className="text-sm text-fg-2 mb-4">
          They’ll use this wallet instead of their own: cash they add, count or spend shows up here, and their cash
          expenses use this wallet’s rate. They can leave any time.
        </p>
        <ul className="space-y-2">
          {candidates.map((uid) => (
            <li key={uid}>
              <button
                type="button"
                disabled={busy}
                onClick={() => share(uid)}
                className="w-full flex items-center gap-3 rounded-xl bg-surface-muted px-3 py-2.5 text-left hover:bg-surface-hover disabled:opacity-50 focus-ring"
              >
                <Avatar uid={uid} name={group.members[uid]?.displayName || '?'} memberIds={group.memberIds} size="md" />
                <span className="text-sm font-medium text-fg truncate">{nameOf(uid)}</span>
              </button>
            </li>
          ))}
        </ul>
      </Modal>

      <ConfirmDialog
        isOpen={removing !== null}
        onClose={() => setRemoving(null)}
        onConfirm={remove}
        loading={busy}
        title={removing === userId ? 'Leave this wallet?' : `Take ${removing ? nameOf(removing) : ''} off?`}
        confirmLabel={removing === userId ? 'Leave' : 'Remove'}
      >
        <p>
          {removing === userId ? 'You’ll be back to your own wallet.' : `${removing ? nameOf(removing) : ''} will be back to their own wallet.`}{' '}
          Cash already added and spent stays in {ownerName} wallet; cash expenses from now on come out of {removing === userId ? 'yours' : 'theirs'}.
        </p>
      </ConfirmDialog>
    </>
  );
}
