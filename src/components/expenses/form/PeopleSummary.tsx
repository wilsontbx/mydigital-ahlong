import Avatar from '@/components/ui/Avatar';
import { formatCurrency } from '@/lib/utils/currency';
import type { GroupMember } from '@/lib/types';

interface Props {
  paidBy: string;
  members: Record<string, GroupMember>;
  memberIds: string[];
  currentUserId?: string;
  participantCount: number;
  amount: number;
  currency: string;
  onChange: () => void;
}

/**
 * "Paid by You · split equally" in one tappable line — the usual case, so the payer and split
 * pickers only open when something's different.
 */
export default function PeopleSummary({ paidBy, members, memberIds, currentUserId, participantCount, amount, currency, onChange }: Props) {
  const payer = paidBy === currentUserId ? 'You' : members[paidBy]?.displayName || 'Former member';
  const between = participantCount === 2 ? 'both of you' : 'everyone';
  // Short enough to fit a phone: "Split equally · JP¥57 each", or who it's between before there's an amount
  const split = amount > 0
    ? `Split equally · ${formatCurrency(amount / participantCount, currency)} each`
    : `Split equally between ${between}`;

  return (
    <div>
      <button
        type="button"
        onClick={onChange}
        aria-label={`${payer} paid, ${participantCount > 1 ? split.toLowerCase() : 'just for you'}. Change who paid and the split`}
        className="w-full flex items-center gap-3 rounded-xl border border-line-strong bg-surface px-3 py-2.5 text-left hover:bg-surface-hover transition-colors focus-ring"
      >
        <Avatar uid={paidBy} name={members[paidBy]?.displayName || '?'} memberIds={memberIds} size="sm" />
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-semibold text-fg truncate">{payer} paid</span>
          <span className="block text-xs text-fg-muted truncate tabular-nums">
            {participantCount > 1 ? split : 'Just for you'}
          </span>
        </span>
        <span className="shrink-0 text-xs font-semibold text-accent">Change</span>
      </button>
    </div>
  );
}
