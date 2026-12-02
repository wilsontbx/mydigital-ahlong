import Link from 'next/link';
import Card from '@/components/ui/Card';
import CategoryIcon from '@/components/ui/CategoryIcon';
import BalanceSummary from '@/components/balances/BalanceSummary';
import InviteCodeDisplay from '@/components/groups/InviteCodeDisplay';
import MemberList from '@/components/groups/MemberList';
import { formatCurrency } from '@/lib/utils/currency';
import { baseAmountOf } from '@/lib/utils/expenseMath';
import type { Expense, GroupMember, SimplifiedDebt } from '@/lib/types';

interface Props {
  debts: SimplifiedDebt[];
  expenses: Expense[];
  members: Record<string, GroupMember>;
  memberIds: string[];
  currentUserId?: string;
  currency: string;
  inviteCode: string;
  groupName: string;
  reportsHref: string;
}

/** Top categories by spend (rate-pending expenses aren't counted — they have no amount yet). */
function topCategories(expenses: Expense[], limit = 5) {
  const byCategory = new Map<string, number>();
  for (const e of expenses) {
    const amt = baseAmountOf(e);
    if (amt > 0) byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + amt);
  }
  return [...byCategory.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit);
}

/**
 * The trip page's second column on wide screens: who pays whom, where the money went, and the
 * members with the invite code. On phones these live in the header, Reports, and Settings instead.
 */
export default function TripSidebar({ debts, expenses, members, memberIds, currentUserId, currency, inviteCode, groupName, reportsHref }: Props) {
  const categories = topCategories(expenses);
  const max = categories[0]?.[1] ?? 0;

  return (
    <div className="space-y-4">
      <Card title="Settle up">
        {debts.length === 0 ? (
          <p className="flex items-center gap-2 rounded-lg bg-accent-soft text-accent px-3 py-2.5 text-sm font-medium">
            <span aria-hidden>✓</span> Everyone’s settled up.
          </p>
        ) : (
          <BalanceSummary debts={debts} members={members} currency={currency} currentUserId={currentUserId} />
        )}
      </Card>

      {categories.length > 0 && (
        <Card
          title="Where it went"
          action={<Link href={reportsHref} className="text-xs font-semibold text-accent hover:underline">Reports →</Link>}
        >
          <ul className="space-y-3">
            {categories.map(([category, amount]) => (
              <li key={category} className="flex items-center gap-3">
                <CategoryIcon category={category} size="sm" />
                <span className="flex-1 min-w-0">
                  <span className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="text-fg-2 truncate">{category}</span>
                    <span className="font-semibold text-fg tabular-nums shrink-0">{formatCurrency(amount, currency)}</span>
                  </span>
                  <span className="mt-1 block h-1.5 rounded-full bg-surface-muted overflow-hidden" aria-hidden>
                    <span className="block h-full rounded-full bg-accent-solid" style={{ width: `${max > 0 ? (amount / max) * 100 : 0}%` }} />
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card title={`Members (${memberIds.length})`}>
        <MemberList members={members} memberIds={memberIds} currentUserId={currentUserId} />
        <div className="mt-4 pt-4 border-t border-line">
          <InviteCodeDisplay code={inviteCode} groupName={groupName} />
        </div>
      </Card>
    </div>
  );
}
