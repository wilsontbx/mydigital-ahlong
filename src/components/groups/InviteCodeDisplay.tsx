'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { routes } from '@/lib/routes';
import { copyText } from '@/lib/utils/clipboard';

/** Open the share sheet with a join link — or copy it where there's no share sheet (most desktops). */
export async function shareInviteLink(code: string, groupName?: string) {
  const url = `${window.location.origin}${routes.joinGroup}?code=${encodeURIComponent(code)}`;
  const text = `Join ${groupName ? `“${groupName}”` : 'my group'} on Ah Long with code ${code}`;
  const data = { title: 'Join my group', text, url };
  if (navigator.share && (!navigator.canShare || navigator.canShare(data))) {
    try {
      await navigator.share(data);
      return;
    } catch (err) {
      // Dismissed the sheet: nothing to do. Anything else (blocked in an iframe, not allowed,
      // a share already open) — fall through and copy instead of failing silently.
      if (err instanceof DOMException && err.name === 'AbortError') return;
    }
  }
  if (await copyText(`${text}: ${url}`)) {
    toast.success('Invite link copied');
  } else {
    // Last resort: show the link so it can be copied by hand
    window.prompt('Copy this invite link:', url);
  }
}

export default function InviteCodeDisplay({ code, groupName }: { code: string; groupName?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (await copyText(code)) {
      setCopied(true);
      toast.success('Invite code copied');
      setTimeout(() => setCopied(false), 2000);
    } else {
      toast.error('Couldn’t copy. Select the code and copy it manually.');
    }
  };

  return (
    <div>
      <div className="flex items-stretch gap-2">
        <div
          className="flex-1 min-w-0 bg-surface-muted border border-line px-3 py-2 rounded-lg font-mono text-lg font-semibold tracking-[0.3em] text-fg text-center select-all"
          aria-label={`Invite code ${code.split('').join(' ')}`}
        >
          {code}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="shrink-0 px-3 rounded-lg border border-line-strong text-sm font-medium text-fg-2 hover:bg-surface-hover transition-colors focus-ring"
        >
          {copied ? 'Copied ✓' : 'Copy'}
        </button>
      </div>
      <button
        type="button"
        onClick={() => shareInviteLink(code, groupName)}
        className="mt-2 w-full h-9 rounded-lg bg-accent-soft text-accent text-sm font-semibold hover:opacity-90 transition-opacity focus-ring"
      >
        Share invite link
      </button>
    </div>
  );
}
