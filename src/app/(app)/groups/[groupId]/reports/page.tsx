'use client';

import { use, useCallback, useMemo, useState } from 'react';
import ScrollRow from '@/components/ui/ScrollRow';
import BackLink from '@/components/ui/BackLink';
import NotFound from '@/components/ui/NotFound';
import { format, parseISO } from 'date-fns';
import { useGroup } from '@/lib/hooks/useGroup';
import { useExpenses } from '@/lib/hooks/useExpenses';
import { formatCurrency } from '@/lib/utils/currency';
import { formatDateRange } from '@/lib/utils/dateFormat';
import { PageSpinner } from '@/components/ui/Spinner';
import StatCard from '@/components/reports/StatCard';
import ReportBuilder from '@/components/reports/ReportBuilder';
import Avatar from '@/components/ui/Avatar';
import SpendingByDate from '@/components/reports/SpendingByDate';
import PaidVsShare from '@/components/reports/PaidVsShare';
import ReportExpenseList from '@/components/reports/ReportExpenseList';
import { useAuth } from '@/lib/contexts/AuthContext';
import type { Expense } from '@/lib/types';
import { baseAmountOf, shareOf } from '@/lib/utils/expenseMath';
import { reportStats } from '@/lib/utils/reportEngine';
import { routes } from '@/lib/routes';

const ALL = 'all';
// Wide screens put the stats in one row (literal classes so Tailwind generates them)
const LG_COLS: Record<number, string> = { 1: 'lg:grid-cols-1', 2: 'lg:grid-cols-2', 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4' };

export default function ReportsPage({ params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = use(params);
  const { group, loading: groupLoading } = useGroup(groupId);
  const { expenses: loadedExpenses, loading: expensesLoading } = useExpenses(groupId);
  // Rate-pending cash has no group-currency amount yet, so it's left out of every report
  const allExpenses = useMemo(() => loadedExpenses.filter((e) => e.base !== null), [loadedExpenses]);
  const pendingCount = loadedExpenses.length - allExpenses.length;
  const { user } = useAuth();
  const [person, setPerson] = useState<string>(ALL);
  const [match, setMatch] = useState<{ ids: Set<string>; filtering: boolean }>({ ids: new Set(), filtering: false });
  const onMatchChange = useCallback((ids: Set<string>, filtering: boolean) => setMatch({ ids, filtering }), []);
  const isPersonView = person !== ALL;

  // Person view: keep only expenses the person shares in, and count only their share.
  // Every chart below then shows that person's spending without needing its own filter.
  const expenses = useMemo<Expense[]>(() => {
    if (!isPersonView) return allExpenses;
    return allExpenses
      .filter((e) => shareOf(e, person) > 0)
      .map((e) => {
        const share = shareOf(e, person);
        return { ...e, base: { ...e.base!, amount: share, shares: { [person]: share } } };
      });
  }, [allExpenses, person, isPersonView]);

  // Original (unscaled) expenses for the list at the bottom, limited to the selected person's splits
  const listExpenses = useMemo(
    () => (isPersonView ? allExpenses.filter((e) => shareOf(e, person) > 0) : allExpenses),
    [allExpenses, person, isPersonView]
  );

  // What the selected person paid out of their own pocket (full amounts, for anyone).
  const personPaid = useMemo(
    () => isPersonView
      ? allExpenses.filter((e) => e.paidBy === person).reduce((sum, e) => sum + baseAmountOf(e), 0)
      : 0,
    [allExpenses, person, isPersonView]
  );

  const stats = useMemo(() => (group ? reportStats(expenses, group) : null), [expenses, group]);

  if (groupLoading || expensesLoading) {
    return <PageSpinner />;
  }

  if (!group) {
    return <NotFound />;
  }

  const personName = isPersonView ? (person === user?.uid ? 'You' : group.members[person]?.displayName || 'Unknown') : '';
  const possessive = person === user?.uid ? 'Your' : `${personName}’s`;
  const money = (n: number) => formatCurrency(n, group.currency);
  const statCards = stats
    ? [
        isPersonView
          ? { label: 'Paid out', value: money(personPaid), subtext: 'From their own pocket' }
          : { label: 'Per person', value: money(stats.avgPerPerson), subtext: `${stats.memberCount} members` },
        stats.topDay.day
          ? { label: 'Biggest day', value: money(stats.topDay.total), subtext: format(parseISO(stats.topDay.day), 'EEE, d MMM') }
          : null,
        stats.topExpense.description
          ? { label: 'Biggest expense', value: money(stats.topExpense.amount), subtext: stats.topExpense.description }
          : null,
        stats.prepaidTotal > 0
          ? { label: 'Pre-paid', value: money(stats.prepaidTotal), subtext: `${money(stats.tripTotal)} during the trip` }
          : null,
      ].filter((c): c is { label: string; value: string; subtext: string } => c !== null)
    : [];

  // The list at the bottom follows the report builder's filters
  const shownList = match.filtering ? listExpenses.filter((e) => match.ids.has(e.id || '')) : listExpenses;

  return (
    <div className="space-y-5">
      <BackLink href={routes.group(groupId)}>{group.name}</BackLink>

      {/* Header: the total, and the trip in one line */}
      <section className="hero p-5 sm:p-6">
        <p className="text-sm font-medium text-white/75">
          {isPersonView ? `${possessive} share of spending` : 'Total spent'}
        </p>
        <p className="text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums mt-1 truncate">
          {formatCurrency(stats?.totalSpent || 0, group.currency)}
        </p>
        <p className="mt-2 text-sm text-white/75 tabular-nums">
          {[
            group.startDate && group.endDate ? formatDateRange(group.startDate, group.endDate) : '',
            stats ? `${stats.count} ${stats.count === 1 ? 'expense' : 'expenses'}` : '',
            stats?.avgPerDay ? `${formatCurrency(stats.avgPerDay, group.currency)}/day` : '',
          ].filter(Boolean).join(' · ')}
        </p>

        {/* Whose spending — everything below follows this */}
        {allExpenses.length > 0 && group.memberIds.length > 1 && (
          <ScrollRow className="mt-4 gap-1.5" role="group" aria-label="Show spending for">
            {[ALL, ...group.memberIds].map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={person === id}
                onClick={() => setPerson(id)}
                className={`shrink-0 inline-flex items-center gap-1.5 h-8 rounded-full text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                  id === ALL ? 'px-3.5' : 'pl-1 pr-3.5'
                } ${person === id ? 'bg-white text-gray-900' : 'bg-white/15 text-white hover:bg-white/25'}`}
              >
                {id === ALL ? (
                  'Everyone'
                ) : (
                  <>
                    <Avatar uid={id} name={group.members[id]?.displayName || '?'} memberIds={group.memberIds} size="xs" />
                    {id === user?.uid ? 'You' : group.members[id]?.displayName || 'Former member'}
                  </>
                )}
              </button>
            ))}
          </ScrollRow>
        )}
      </section>

      {pendingCount > 0 && (
        <p className="rounded-xl bg-owe-soft text-owe text-xs font-medium px-3 py-2">
          ⏳ {pendingCount} cash {pendingCount === 1 ? 'expense is' : 'expenses are'} waiting for a cash rate and not included yet.
        </p>
      )}

      {expenses.length === 0 ? (
        <div className="surface text-center py-16 px-4">
          <div className="text-4xl mb-3" aria-hidden>📊</div>
          <p className="text-fg font-semibold">
            {isPersonView ? `No expenses for ${personName}` : 'No expenses yet'}
          </p>
          <p className="text-sm text-fg-muted mt-1">
            {isPersonView ? 'They haven’t been included in any expense split yet.' : 'Add a few expenses and your charts will show up here.'}
          </p>
        </div>
      ) : (
        <>
          {stats && statCards.length > 0 && (
            // One panel; the 1px gaps show the line colour between the figures
            <div className={`grid grid-cols-2 ${LG_COLS[statCards.length]} gap-px rounded-2xl overflow-hidden border border-line bg-line shadow-[var(--shadow-card)]`}>
              {statCards.map((c, i) => (
                <div key={c.label} className={`grid ${statCards.length % 2 === 1 && i === statCards.length - 1 ? 'col-span-2 lg:col-span-1' : ''}`}>
                  <StatCard {...c} />
                </div>
              ))}
            </div>
          )}

          {/* Wide screens: the breakdown and charts on the left, the expenses beside them */}
          <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
            <div className="space-y-4 min-w-0">
              <ReportBuilder
                key={person}
                expenses={expenses}
                groupId={groupId}
                groupName={group.name}
                members={group.members}
                memberIds={group.memberIds}
                currency={group.currency}
                startDate={group.startDate}
                endDate={group.endDate}
                currentUserId={user?.uid}
                singlePerson={isPersonView}
                onMatchChange={onMatchChange}
              />

              <SpendingByDate
                expenses={expenses}
                currency={group.currency}
                startDate={group.startDate}
                endDate={group.endDate}
                members={group.members}
                memberIds={group.memberIds}
                showPeople={!isPersonView}
              />
              {!isPersonView && (
                <PaidVsShare
                  expenses={expenses}
                  members={group.members}
                  memberIds={group.memberIds}
                  currency={group.currency}
                  currentUserId={user?.uid}
                />
              )}
            </div>

            {/* Expense list — follows the report's filters */}
            <section className="surface p-4 sm:p-5 min-w-0">
              <ReportExpenseList
                title={
                  <>
                    {match.filtering ? 'Matching expenses' : isPersonView ? `${possessive} expenses` : 'All expenses'}
                    <span className="text-fg-muted font-normal"> {shownList.length}</span>
                  </>
                }
                expenses={shownList}
                members={group.members}
                currency={group.currency}
                groupId={groupId}
                person={isPersonView ? person : undefined}
                currentUserId={user?.uid}
              />
            </section>
          </div>
        </>
      )}
    </div>
  );
}
