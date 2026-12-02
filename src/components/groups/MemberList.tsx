import type { GroupMember } from '@/lib/types';
import Avatar from '@/components/ui/Avatar';

interface MemberListProps {
  members: Record<string, GroupMember>;
  /** Group member order, so avatar colours match the rest of the group's screens. */
  memberIds?: string[];
  currentUserId?: string;
}

export default function MemberList({ members, memberIds, currentUserId }: MemberListProps) {
  // You first, then everyone else alphabetically
  // Active members only — people who left stay in `members` just so old expenses keep their names
  const entries = Object.entries(members).filter(([, m]) => m.status !== 'left').sort(([a, ma], [b, mb]) => {
    if (a === currentUserId) return -1;
    if (b === currentUserId) return 1;
    return (ma.displayName || '').localeCompare(mb.displayName || '');
  });

  return (
    <ul className="divide-y divide-line -my-2">
      {entries.map(([uid, member]) => (
        <li key={uid} className="py-2.5 flex items-center gap-3">
          <Avatar uid={uid} name={member.displayName || '?'} memberIds={memberIds || Object.keys(members)} size="md" />
          <div className="min-w-0">
            <p className="text-sm font-medium text-fg truncate">
              {member.displayName}
              {uid === currentUserId && <span className="ml-1.5 text-xs font-medium text-accent">You</span>}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
