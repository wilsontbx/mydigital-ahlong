'use client';

import { use, useMemo } from 'react';
import Link from 'next/link';
import { useGroup } from '@/lib/hooks/useGroup';
import { useExpenses } from '@/lib/hooks/useExpenses';
import { useAuth } from '@/lib/contexts/AuthContext';
import { formatCurrency } from '@/lib/utils/currency';
import { formatDateRange } from '@/lib/utils/dateFormat';
import { groupSummary } from '@/lib/utils/balances';
import { simplifyDebts } from '@/lib/utils/debtSimplifier';
import { groupExpensesByDay } from '@/lib/utils/expenseList';
import { AvatarStack } from '@/components/ui/Avatar';
import { buttonClasses } from '@/components/ui/Button';
import Spinner, { PageSpinner } from '@/components/ui/Spinner';
import Card from '@/components/ui/Card';
import BackLink from '@/components/ui/BackLink';
import NotFound from '@/components/ui/NotFound';
import EmptyState from '@/components/ui/EmptyState';
import ScrollToTop from '@/components/ui/ScrollToTop';
import { shareInviteLink } from '@/components/groups/InviteCodeDisplay';
import ExpenseList from '@/components/expenses/ExpenseList';
import BalanceSummary from '@/components/balances/BalanceSummary';
import TripSidebar from '@/components/groups/TripSidebar';
import { useCashWallet } from '@/lib/hooks/useCashWallet';
import { cashNeedingRate } from '@/lib/utils/cashWallet';
import { routes } from '@/lib/routes';

/** "A", "A and B", "A, B +2". */
function listNames(names: string[]) {
  if (names.length <= 2) return names.join(' and ');
  return `${names.slice(0, 2).join(', ')} +${names.length - 2}`;
}

export default function GroupDetailPage({ params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = use(params);
  const { group, loading: groupLoading } = useGroup(groupId);
  const { expenses, loading: expensesLoading } = useExpenses(groupId);
  const { user } = useAuth();

  // Balances and the total are worked out from the expenses — they aren't stored
  const { balances, net: myNet, total } = useMemo(() => groupSummary(expenses, user?.uid), [expenses, user?.uid]);
  const debts = useMemo(() => simplifyDebts(balances), [balances]);
  const myShare = useMemo(
    () => groupExpensesByDay(expenses, { currentUserId: user?.uid, sortDir: 'desc' }).summary.myTotal,
    [expenses, user?.uid]
  );

  // Cash expenses from your wallet (yours or the one you share) waiting for its cash rate — e.g.
  // ones a friend recorded for you, since they can't see your rate. Same rule as the Cash page.
  const { wallet, walletId } = useCashWallet(groupId, group, expenses, user?.uid);
  const needsRate = useMemo(() => {
    if (!group || !walletId || !wallet) return null;
    const byCurrency = cashNeedingRate(expenses, wallet.pockets, walletId, group);
    const count = [...byCurrency.values()].reduce((n, x) => n + x.list.length, 0);
    if (count === 0) return null;
    return {
      count,
      currencies: [...byCurrency.keys()].join(' / '),
      // You already have a rate for at least one currency: they just need updating to it
      canUpdate: [...byCurrency.values()].some((x) => x.rate !== null),
    };
  }, [wallet, walletId, expenses, group]);

  if (groupLoading) return <PageSpinner />;
  if (!group) return <NotFound />;

  const memberCount = group.memberIds.length;
  const addHref = routes.newExpense(groupId);
  const settled = Math.abs(myNet) < 0.01;
  const memberNames = Object.fromEntries(Object.entries(group.members).map(([id, m]) => [id, m.displayName]));
  const nameOf = (uid: string) => group.members[uid]?.displayName || 'Former member';

  // Your balance, said with names: "SC pays you", or "You're owed" + "from A, B +1"
  const owedBy = debts.filter((d) => d.to === user?.uid).map((d) => nameOf(d.from));
  const owedTo = debts.filter((d) => d.from === user?.uid).map((d) => nameOf(d.to));
  const people = myNet > 0 ? owedBy : owedTo;
  const balanceLabel = settled
    ? 'Your balance'
    : people.length === 1
      ? myNet > 0 ? `${people[0]} pays you` : `You pay ${people[0]}`
      : myNet > 0 ? 'You’re owed' : 'You owe';
  const balanceFrom = !settled && people.length > 1 ? `${myNet > 0 ? 'from' : 'to'} ${listNames(people)}` : null;
  // Your own debts are in the header; only other people's need a list
  const otherDebts = debts.filter((d) => d.from !== user?.uid && d.to !== user?.uid);

  return (
    <div className="max-w-3xl lg:max-w-6xl mx-auto">
      <BackLink href="/dashboard">Your groups</BackLink>

      {/* Phones: one column. Wide screens: the trip and its expenses, plus a sidebar */}
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-6 lg:items-start">
        <div className="min-w-0">

          {/* Header: the trip, where you stand, and the main actions */}
          <section className="hero p-5 sm:p-6 mb-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight truncate">{group.name}</h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-white/80">
                  <span className="truncate">
                    {group.startDate && group.endDate ? formatDateRange(group.startDate, group.endDate) : `${memberCount} ${memberCount === 1 ? 'member' : 'members'}`}
                    {group.description && ` · ${group.description}`}
                  </span>
                  <span className="flex items-center gap-2">
                    <AvatarStack ids={group.memberIds} names={memberNames} memberIds={group.memberIds} max={5} size="sm" ringClass="ring-white/30" />
                    <button
                      type="button"
                      onClick={() => shareInviteLink(group.inviteCode, group.name)}
                      className="h-7 px-2.5 inline-flex items-center gap-1 rounded-full bg-white/15 border border-white/20 text-xs font-semibold text-white hover:bg-white/25 transition-colors focus-ring"
                    >
                      <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                      </svg>
                      Invite
                    </button>
                  </span>
                </div>
              </div>
              <Link
                href={routes.settings(groupId)}
                className="hero-btn !h-10 !w-10 !p-0 shrink-0"
                aria-label="Group settings"
                title="Group settings"
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </Link>
            </div>

            {/* Where you stand — one number, said with names */}
            <div className="mt-5">
              <p className="text-sm font-medium text-white/80">{balanceLabel}</p>
              <p className="text-3xl font-bold tracking-tight tabular-nums truncate">
                {expensesLoading ? '…' : settled ? 'All settled ✓' : formatCurrency(Math.abs(myNet), group.currency)}
              </p>
              {balanceFrom && <p className="text-sm text-white/80 truncate">{balanceFrom}</p>}
              {!expensesLoading && total > 0 && (
                <p className="mt-2 text-xs text-white/70 tabular-nums">
                  Trip {formatCurrency(total, group.currency)}
                  {user && <> · Your share {formatCurrency(myShare, group.currency)}</>}
                </p>
              )}
            </div>

            {/* Three across a phone without wrapping: "Add" there, "Add expense" where there's room */}
            <div className="flex gap-2 mt-5 whitespace-nowrap">
              <Link href={addHref} aria-label="Add expense" className="hero-btn-primary flex-1 !px-3 sm:flex-none sm:!px-4">
                <svg className="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                </svg>
                <span className="sm:hidden">Add</span>
                <span className="hidden sm:inline">Add expense</span>
              </Link>
              <Link href={routes.reports(groupId)} className="hero-btn flex-1 !px-3 sm:flex-none sm:!px-4">
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
                Reports
              </Link>
              <Link href={routes.cash(groupId)} className="hero-btn flex-1 !px-3 sm:flex-none sm:!px-4">
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
                Cash
              </Link>
            </div>
          </section>

          {needsRate && (
            <Link
              href={routes.cash(groupId)}
              className="mb-4 flex items-center gap-3 rounded-2xl border border-owe/30 bg-owe-soft px-4 py-3 text-owe hover:opacity-90 transition-opacity focus-ring"
            >
              <span aria-hidden className="text-lg">⏳</span>
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-semibold">
                  {needsRate.count} of your cash {needsRate.count === 1 ? 'expense needs' : 'expenses need'} your {needsRate.currencies} rate
                </span>
                <span className="block text-xs opacity-80">
                  {needsRate.canUpdate ? 'Tap to update them to your average cash rate.' : 'They’re not in totals yet — add what your cash cost.'}
                </span>
              </span>
              <span aria-hidden>→</span>
            </Link>
          )}

          <div className="space-y-4">
            {!expensesLoading && otherDebts.length > 0 && (
              <Card title="Between others" className="lg:hidden">
                <BalanceSummary debts={otherDebts} members={group.members} currency={group.currency} currentUserId={user?.uid} />
              </Card>
            )}

            {/* With expenses, the list draws its own heading (with search and filter beside it) */}
            <Card title={expensesLoading || expenses.length === 0 ? 'Expenses' : undefined}>
              {expensesLoading ? (
                <div className="py-8"><Spinner /></div>
              ) : expenses.length === 0 ? (
                <EmptyState
                  icon={<span className="text-2xl" aria-hidden>🧾</span>}
                  title="No expenses yet"
                  description="Add the first one — a meal, a Grab ride, the hotel — and balances update automatically."
                  action={<Link href={addHref} className={buttonClasses('primary')}>Add expense</Link>}
                />
              ) : (
                <ExpenseList
                  expenses={expenses}
                  members={group.members}
                  memberIds={group.memberIds}
                  tripStart={group.startDate}
                  currency={group.currency}
                  groupId={groupId}
                  currentUserId={user?.uid}
                />
              )}
            </Card>
          </div>
        </div>

        {/* Wide screens only — on phones these are in the header, Reports and Settings */}
        <aside className="hidden lg:block lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto no-scrollbar min-w-0">
          {!expensesLoading && (
            <TripSidebar
              debts={debts}
              expenses={expenses}
              members={group.members}
              memberIds={group.memberIds}
              currentUserId={user?.uid}
              currency={group.currency}
              inviteCode={group.inviteCode}
              groupName={group.name}
              reportsHref={routes.reports(groupId)}
            />
          )}
        </aside>
      </div>

      {/* Mobile: keep "Add expense" in thumb reach once the header scrolls away */}
      {expenses.length > 0 && (
        <Link
          href={addHref}
          className="sm:hidden fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] right-[max(1.25rem,env(safe-area-inset-right))] z-30 h-14 w-14 rounded-full bg-accent-solid text-on-accent shadow-lg flex items-center justify-center focus-ring"
          aria-label="Add expense"
        >
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
        </Link>
      )}
      {/* Above the add button on mobile; bottom-right on larger screens */}
      <ScrollToTop className="bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-[max(1.625rem,env(safe-area-inset-right))] sm:bottom-[calc(1.5rem+env(safe-area-inset-bottom))] sm:right-6" />
    </div>
  );
}
