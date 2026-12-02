import type { Expense, Group } from '@/lib/types';
import GroupCard from './GroupCard';

export default function GroupList({ groups, expensesByGroup, currentUserId }: {
  groups: Group[];
  expensesByGroup: Record<string, Expense[]>;
  currentUserId?: string;
}) {
  return (
    <div className="grid gap-3 sm:gap-4 sm:grid-cols-2">
      {groups.map((group) => (
        <GroupCard key={group.id} group={group} expenses={group.id ? expensesByGroup[group.id] : undefined} currentUserId={currentUserId} />
      ))}
    </div>
  );
}
