import Avatar from '@/components/ui/Avatar';
import type { GroupMember } from '@/lib/types';
import { labelCls } from './styles';

interface Props {
  /** Members in display order (you first). */
  people: string[];
  memberIds: string[];
  members: Record<string, GroupMember>;
  currentUserId?: string;
  value: string;
  onChange: (uid: string) => void;
}

/** "Who paid?" — one tap, no dropdown. */
export default function PayerPicker({ people, memberIds, members, currentUserId, value, onChange }: Props) {
  return (
    <fieldset>
      <legend className={labelCls}>Who paid?</legend>
      <div className="flex flex-wrap gap-2">
        {people.map((uid) => (
          <button
            key={uid}
            type="button"
            aria-pressed={value === uid}
            onClick={() => onChange(uid)}
            className="chip !py-1 !pl-1 !pr-3 !text-sm focus-ring"
          >
            <Avatar uid={uid} name={members[uid]?.displayName || 'Former member'} memberIds={memberIds} size="sm" />
            {uid === currentUserId ? 'You' : members[uid]?.displayName || 'Former member'}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
