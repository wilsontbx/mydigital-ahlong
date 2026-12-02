import Avatar from '@/components/ui/Avatar';
import { formatCurrency } from '@/lib/utils/currency';
import type { GroupMember, SplitType } from '@/lib/types';
import SplitSelector from '../SplitSelector';

interface Props {
  /** Members in display order (you first). */
  people: string[];
  memberIds: string[];
  members: Record<string, GroupMember>;
  currentUserId?: string;
  participants: string[];
  onToggle: (uid: string) => void;
  /** "Everyone" / "Just me". */
  onSetParticipants: (uids: string[]) => void;
  amount: number;
  currency: string;
  splitType: SplitType;
  onSplitTypeChange: (type: SplitType) => void;
  showDetails: boolean;
  onShowDetailsChange: (show: boolean) => void;
  exactAmounts: Record<string, number>;
  onExactAmountsChange: (amounts: Record<string, number>) => void;
  percentages: Record<string, number>;
  onPercentagesChange: (percentages: Record<string, number>) => void;
}

/** "For whom?" — who shares the cost, and (optionally) how it's split. */
export default function SplitSection(p: Props) {
  const everyoneIn = p.participants.length === p.memberIds.length;
  const eachShare = p.participants.length > 0 ? p.amount / p.participants.length : 0;
  const nameOf = (uid: string) => (uid === p.currentUserId ? 'You' : p.members[uid]?.displayName || 'Former member');

  return (
    <fieldset aria-labelledby="split-between-label">
      <div className="flex items-center justify-between mb-2">
        <span id="split-between-label" className="text-sm font-semibold text-fg">
          For whom? <span className="font-normal text-fg-muted">· {p.participants.length} of {p.memberIds.length}</span>
        </span>
        <button
          type="button"
          onClick={() => p.onSetParticipants(everyoneIn ? (p.currentUserId ? [p.currentUserId] : []) : p.memberIds)}
          className="text-xs font-semibold text-accent hover:underline"
        >
          {everyoneIn ? 'Just me' : 'Everyone'}
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {p.people.map((uid) => {
          const on = p.participants.includes(uid);
          return (
            <button
              key={uid}
              type="button"
              aria-pressed={on}
              onClick={() => p.onToggle(uid)}
              className={`chip !py-1 !pl-1 !pr-3 !text-sm focus-ring ${on ? '' : 'opacity-60'}`}
            >
              <span className="relative">
                <Avatar uid={uid} name={p.members[uid]?.displayName || 'Former member'} memberIds={p.memberIds} size="sm" className={on ? '' : 'grayscale'} />
                {on && (
                  <span className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full bg-accent-solid text-on-accent text-[8px] font-bold flex items-center justify-center ring-2 ring-surface" aria-hidden>
                    ✓
                  </span>
                )}
              </span>
              {nameOf(uid)}
            </button>
          );
        })}
      </div>

      {p.participants.length === 0 ? (
        <p className="mt-2 text-xs text-danger">Pick at least one person.</p>
      ) : (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-surface-muted px-3 py-2.5">
          <p className="text-sm text-fg-2">
            {p.splitType === 'equal' || !p.showDetails ? (
              p.amount > 0 ? (
                <>
                  <span className="font-semibold text-fg tabular-nums">{formatCurrency(eachShare, p.currency)}</span>
                  {p.participants.length > 1 ? ' each, split equally' : ''}
                </>
              ) : (
                'Split equally'
              )
            ) : p.splitType === 'exact' ? 'Split by amounts' : 'Split by percentage'}
          </p>
          {p.participants.length > 1 && (
            <button
              type="button"
              onClick={() => {
                if (p.showDetails) p.onSplitTypeChange('equal');
                p.onShowDetailsChange(!p.showDetails);
              }}
              className="shrink-0 text-xs font-semibold text-accent hover:underline"
            >
              {p.showDetails ? 'Split equally' : 'Split differently'}
            </button>
          )}
        </div>
      )}

      {p.showDetails && p.participants.length > 0 && p.amount > 0 && (
        <div className="mt-3">
          <SplitSelector
            splitType={p.splitType}
            onSplitTypeChange={p.onSplitTypeChange}
            amount={p.amount}
            currency={p.currency}
            participants={p.participants}
            members={p.members}
            currentUserId={p.currentUserId}
            amounts={p.exactAmounts}
            onAmountsChange={p.onExactAmountsChange}
            percentages={p.percentages}
            onPercentagesChange={p.onPercentagesChange}
          />
        </div>
      )}
    </fieldset>
  );
}
