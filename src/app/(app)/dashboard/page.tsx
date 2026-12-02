'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { useAuth } from '@/lib/contexts/AuthContext';
import { useGroups } from '@/lib/hooks/useGroups';
import { useGroupsExpenses } from '@/lib/hooks/useGroupsExpenses';
import { sharesInOwnCurrency } from '@/lib/utils/expenseMath';
import { totalsByCurrency } from '@/lib/utils/balances';
import { formatCurrency } from '@/lib/utils/currency';
import { timeAgo } from '@/lib/utils/dateFormat';
import GroupList from '@/components/groups/GroupList';
import EmptyState from '@/components/ui/EmptyState';
import CategoryIcon from '@/components/ui/CategoryIcon';
import Card from '@/components/ui/Card';
import { buttonClasses } from '@/components/ui/Button';
import { PageSpinner } from '@/components/ui/Spinner';
import { routes } from '@/lib/routes';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { groups, loading } = useGroups();
  // Balances aren't stored — they're worked out from each group's expenses
  const { byGroup, recent: activity, loading: activityLoading } = useGroupsExpenses(groups);
  const totals = useMemo(() => totalsByCurrency(groups, byGroup, user?.uid), [groups, byGroup, user?.uid]);

  if (loading) return <PageSpinner />;

  const firstName = user?.displayName?.split(' ')[0];
  const currencies = Object.keys(totals);
  const allSettled = currencies.length === 0;

  // Only what's not zero: most of the time you're owed, or you owe — rarely both
  const balanceLines = [
    { label: 'You’re owed', amounts: currencies.filter((c) => totals[c].owed > 0).map((c) => formatCurrency(totals[c].owed, c)) },
    { label: 'You owe', amounts: currencies.filter((c) => totals[c].owe > 0).map((c) => formatCurrency(totals[c].owe, c)) },
  ].filter((l) => l.amounts.length > 0);
  // With one group, its name on every activity row says nothing new
  const showGroupName = groups.length > 1;

  return (
    <div className="space-y-6">
      {/* Overview: the one number that matters across your groups */}
      <section className="hero p-5 sm:p-7">
        <p className="text-sm text-white/80">{greeting()}{firstName ? `, ${firstName}` : ''}</p>

        {groups.length === 0 ? (
          <>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight">Split bills without the awkward maths</h1>
            <p className="mt-2 text-sm text-white/80 max-w-md">
              Create a group for a trip, your housemates or a dinner, and we’ll keep track of who owes whom.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href={routes.newGroup} className="hero-btn-primary">
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                </svg>
                New group
              </Link>
              <Link href={routes.joinGroup} className="hero-btn">Join with code</Link>
            </div>
          </>
        ) : activityLoading ? (
          <p className="mt-2 h-9 w-44 rounded-lg bg-white/15 animate-pulse" aria-label="Loading your balance" />
        ) : allSettled ? (
          <>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight">You’re all settled up</h1>
            <p className="mt-1 text-sm text-white/80">
              Nobody owes anybody across your {groups.length} {groups.length === 1 ? 'group' : 'groups'}.
            </p>
          </>
        ) : (
          <>
            <h1 className="sr-only">Your balance</h1>
            <div className={`mt-2 grid gap-4 ${balanceLines.length > 1 ? 'grid-cols-2' : ''}`}>
              {balanceLines.map((l) => (
                <div key={l.label} className="min-w-0">
                  <p className="text-sm text-white/75">{l.label}</p>
                  {l.amounts.map((a) => (
                    <p key={a} className={`font-extrabold tracking-tight tabular-nums truncate ${balanceLines.length > 1 ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl'}`}>
                      {a}
                    </p>
                  ))}
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {groups.length === 0 ? (
        <Card>
          <EmptyState
            icon={<span className="text-3xl" aria-hidden>✈️</span>}
            title="No groups yet"
            description="Start one and share its invite code, or join a group a friend already set up."
            action={<Link href={routes.newGroup} className={buttonClasses('primary')}>Create your first group</Link>}
          />
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3 lg:items-start">
          <section className="lg:col-span-2 min-w-0">
            <div className="flex items-center justify-between gap-2 mb-2">
              <h2 className="text-sm font-semibold text-fg">
                Your groups <span className="text-fg-muted font-normal">{groups.length}</span>
              </h2>
              {/* Starting or joining a group is rare — small, but always here */}
              <div className="flex items-center gap-1">
                <Link href={routes.joinGroup} className="h-9 px-3 inline-flex items-center rounded-lg text-xs font-semibold text-fg-2 hover:bg-surface-hover focus-ring">
                  Join
                </Link>
                <Link href={routes.newGroup} className="h-9 px-3 inline-flex items-center gap-1 rounded-lg text-xs font-semibold text-accent bg-accent-soft hover:opacity-90 focus-ring">
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                  </svg>
                  New group
                </Link>
              </div>
            </div>
            <GroupList groups={groups} expensesByGroup={byGroup} currentUserId={user?.uid} />
          </section>

          <section className="min-w-0">
            <h2 className="h-9 mb-2 flex items-center text-sm font-semibold text-fg">Recent activity</h2>
            <Card padding="sm">
              {activityLoading ? (
                <ul className="space-y-3" aria-hidden>
                  {[0, 1, 2].map((i) => (
                    <li key={i} className="flex items-center gap-3 animate-pulse">
                      <span className="h-10 w-10 rounded-xl bg-surface-muted" />
                      <span className="flex-1 space-y-1.5">
                        <span className="block h-3 w-2/3 rounded bg-surface-muted" />
                        <span className="block h-2.5 w-1/2 rounded bg-surface-muted" />
                      </span>
                    </li>
                  ))}
                </ul>
              ) : activity.length === 0 ? (
                <p className="text-sm text-fg-muted py-4 text-center">No expenses yet. They’ll show up here as your groups add them.</p>
              ) : (
                <ul className="-my-1 divide-y divide-line">
                  {activity.map(({ expense, group }) => {
                    const payer = expense.paidBy === user?.uid ? 'You' : group.members[expense.paidBy]?.displayName || 'Someone';
                    // Rate pending: no group-currency amount yet, so show it in its own currency
                    const shares = expense.base ? expense.base.shares : sharesInOwnCurrency(expense);
                    const myShare = user?.uid ? shares[user.uid] || 0 : 0;
                    const total = expense.base ? expense.base.amount : expense.amount;
                    const shownCurrency = expense.base ? group.currency : expense.currency;
                    const youPaid = expense.paidBy === user?.uid;
                    return (
                      <li key={`${group.id}-${expense.id}`}>
                        <Link
                          href={routes.group(group.id!)}
                          className="flex items-center gap-3 py-2.5 -mx-2 px-2 rounded-lg hover:bg-surface-hover transition-colors focus-ring"
                        >
                          <CategoryIcon category={expense.category} />
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-medium text-fg truncate">{expense.description}</span>
                            <span className="block text-xs text-fg-muted truncate">
                              {payer} paid
                              {showGroupName && ` · ${group.name}`}
                              {typeof expense.createdAt?.toDate === 'function' && ` · ${timeAgo(expense.createdAt)}`}
                            </span>
                          </span>
                          <span className="text-right shrink-0">
                            <span className="block text-sm font-semibold text-fg tabular-nums">
                              {formatCurrency(total, shownCurrency)}
                            </span>
                            {/* Same words as the trip page's list, rather than a bare +/− */}
                            {youPaid && total - myShare > 0.005 ? (
                              <span className="block text-xs font-medium text-positive tabular-nums">you lent {formatCurrency(total - myShare, shownCurrency)}</span>
                            ) : !youPaid && myShare > 0 ? (
                              <span className="block text-xs font-medium text-owe tabular-nums">you owe {formatCurrency(myShare, shownCurrency)}</span>
                            ) : null}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </section>
        </div>
      )}
    </div>
  );
}
