'use client';

import { use, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import BackLink from '@/components/ui/BackLink';
import NotFound from '@/components/ui/NotFound';
import Card from '@/components/ui/Card';
import EmptyState from '@/components/ui/EmptyState';
import { PageSpinner } from '@/components/ui/Spinner';
import { buttonClasses } from '@/components/ui/Button';
import CashActivity from '@/components/cash/CashActivity';
import CashPocketCard, { PocketStats } from '@/components/cash/CashPocketCard';
import CashEntryModal, { type CashModalMode } from '@/components/cash/CashEntryModal';
import WalletSharing from '@/components/cash/WalletSharing';
import { useGroup } from '@/lib/hooks/useGroup';
import { useExpenses } from '@/lib/hooks/useExpenses';
import { useCashWallet } from '@/lib/hooks/useCashWallet';
import { useAuth } from '@/lib/contexts/AuthContext';
import { averageAfter, cashNeedingRate, formatRate, myCashExpenses } from '@/lib/utils/cashWallet';
import { repriceExpenses } from '@/lib/services/expenseService';
import { POPULAR_CURRENCIES } from '@/lib/utils/currencies';
import { formatCurrency } from '@/lib/utils/currency';
import type { CashEntry } from '@/lib/types';
import { routes } from '@/lib/routes';

export default function CashPage({
  params,
  searchParams,
}: {
  params: Promise<{ groupId: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { groupId } = use(params);
  // ?add=THB — sent here from the expense form to add the exchange that converts pending expenses
  const { add } = use(searchParams);
  const addCurrency = typeof add === 'string' && /^[A-Z]{3}$/.test(add) ? add : undefined;
  const router = useRouter();
  const { user } = useAuth();
  const { group, loading: groupLoading } = useGroup(groupId);
  const { expenses, loading: expensesLoading } = useExpenses(groupId);
  const { wallet, walletId, users, loading: entriesLoading, error } = useCashWallet(groupId, group, expenses, user?.uid);
  const [modal, setModal] = useState<CashModalMode | null>(addCurrency ? 'topup' : null);
  const [modalCurrency, setModalCurrency] = useState<string | undefined>(addCurrency);
  const [converting, setConverting] = useState<string | null>(null);

  if (groupLoading || expensesLoading || entriesLoading) return <PageSpinner />;
  if (!group || !user || !wallet || !walletId) return <NotFound />;

  const { pockets, events, totalInGroupCurrency } = wallet;
  const isShared = users.length > 1;

  // The wallet's foreign cash expenses that aren't at its current average rate (pending or older rate)
  const outOfDate = cashNeedingRate(expenses, pockets, walletId, group);

  const currencies = [...new Set([
    ...(addCurrency ? [addCurrency] : []),
    group.currency,
    ...pockets.map((p) => p.currency),
    ...outOfDate.keys(),
    ...POPULAR_CURRENCIES.map((c) => c.code),
  ])];

  const closeModal = () => {
    setModal(null);
    if (addCurrency) router.replace(routes.cash(groupId), { scroll: false });
  };

  // Every cash expense in a currency follows the wallet's average rate for it — whoever in the
  // wallet paid. Re-price them all (and balances) whenever that average changes; no average →
  // back to rate pending.
  const reprice = async (currency: string, rate: number | null) => {
    const list = myCashExpenses(expenses, walletId, currency, group);
    if (list.length === 0) return;
    setConverting(currency);
    try {
      const n = await repriceExpenses(groupId, group.currency, list, rate);
      if (n > 0) {
        toast.success(rate === null
          ? `${n} ${currency} ${n === 1 ? 'expense is' : 'expenses are'} back to rate pending`
          : `Updated ${n} ${currency} ${n === 1 ? 'expense' : 'expenses'} to your average: 1 ${currency} = ${formatRate(rate)} ${group.currency}`);
      }
    } catch {
      toast.error('Couldn’t update your cash expenses. Please try again.');
    } finally {
      setConverting(null);
    }
  };

  // Adding or deleting a top-up with a cost changes your average — re-price to the new one
  const pocketFor = (currency: string) => pockets.find((x) => x.currency === currency);
  const onTopupSaved = ({ currency, amount, cost }: { currency: string; amount: number; cost?: number }) => {
    if (cost) reprice(currency, averageAfter(pocketFor(currency), amount, cost, 1));
  };
  const onEntryDeleted = (entry: CashEntry) => {
    if (entry.type === 'topup' && entry.cost) reprice(entry.currency, averageAfter(pocketFor(entry.currency), entry.amount, entry.cost.amount, -1));
  };

  const single = pockets.length === 1 ? pockets[0] : null;
  const open = (mode: CashModalMode, currency?: string) => {
    setModalCurrency(currency ?? pockets[0]?.currency);
    setModal(mode);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <BackLink href={routes.group(groupId)}>{group.name}</BackLink>

      {/* Hero: what's in your wallet. With one currency, its details are here too (no separate card) */}
      <section className="hero p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-white/80">{isShared ? 'Shared cash on hand' : 'Your cash on hand'}</p>
            <p className="text-3xl sm:text-4xl font-bold tracking-tight tabular-nums truncate">
              {single
                ? formatCurrency(single.balance, single.currency)
                : pockets.length === 0
                  ? formatCurrency(0, group.currency)
                  : totalInGroupCurrency !== null
                    ? `≈ ${formatCurrency(totalInGroupCurrency, group.currency)}`
                    : `${pockets.length} currencies`}
            </p>
            {single && single.currency !== group.currency && totalInGroupCurrency !== null && (
              <p className="text-sm text-white/80 tabular-nums">≈ {formatCurrency(totalInGroupCurrency, group.currency)}</p>
            )}
          </div>
          {isShared ? (
            <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white/85" title="Only the people sharing this wallet can see it">
              <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              Shared · {users.length}
            </span>
          ) : (
            <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white/85" title="Only you can see your cash">
              <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
              Only you
            </span>
          )}
        </div>
        {single && (
          <div className="mt-3">
            <PocketStats pocket={single} group={group} onHero />
          </div>
        )}
        <div className="flex gap-2 mt-5">
          <button type="button" onClick={() => open('topup')} className="hero-btn-primary flex-1 sm:flex-none">
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            Add cash
          </button>
          <button type="button" onClick={() => open('count')} disabled={pockets.length === 0} className="hero-btn flex-1 sm:flex-none disabled:opacity-50">
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
            </svg>
            Count cash
          </button>
        </div>
      </section>

      {error && (
        <p role="alert" className="rounded-xl bg-danger-soft text-danger text-sm px-4 py-3">{error}</p>
      )}

      {/* Cash expenses not at your current average rate */}
      {outOfDate.size > 0 && (
        <Card title="Needs your cash rate">
          <p className="text-xs text-fg-muted -mt-1 mb-3">
            Your cash expenses use your average rate for each currency. Pending ones aren’t in totals or balances yet.
          </p>
          <ul className="space-y-2">
            {[...outOfDate.entries()].map(([currency, { list, rate }]) => {
              const pending = list.filter((e) => !e.base).length;
              const sum = list.reduce((t, e) => t + e.amount, 0);
              return (
                <li key={currency} className="flex items-center justify-between gap-3 rounded-xl bg-surface-muted px-3 py-2.5">
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-fg tabular-nums">{formatCurrency(sum, currency)}</span>
                    <span className="block text-xs text-fg-muted truncate">
                      {pending > 0 && `${pending} pending`}
                      {pending > 0 && list.length > pending && ' · '}
                      {list.length > pending && `${list.length - pending} at an older rate`}
                      {' · '}{list.map((e) => e.description).join(', ')}
                    </span>
                  </span>
                  {rate ? (
                    <button
                      type="button"
                      onClick={() => reprice(currency, rate)}
                      disabled={converting !== null}
                      className="shrink-0 h-8 px-3 rounded-lg bg-accent-solid text-on-accent text-xs font-semibold disabled:opacity-50 focus-ring"
                    >
                      {converting === currency ? 'Updating…' : `Use ${formatRate(rate)}`}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => open('topup', currency)}
                      className="shrink-0 h-8 px-3 rounded-lg bg-accent-soft text-accent text-xs font-semibold focus-ring"
                    >
                      Add {currency} exchange
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {/* One card per currency — only when there's more than one (one currency is in the header) */}
      {pockets.length > 1 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {pockets.map((p) => (
            <CashPocketCard key={p.currency} pocket={p} group={group} />
          ))}
        </div>
      )}

      <Card title="Activity">
        {events.length === 0 ? (
          <EmptyState
            icon={<span className="text-2xl" aria-hidden>💵</span>}
            title="Track the cash in your wallet"
            description="Add cash when you withdraw or exchange money. Expenses you pay in cash come off automatically, so you always know what’s left."
            action={
              <div className="flex flex-col sm:flex-row gap-2">
                <button type="button" onClick={() => open('topup')} className={buttonClasses('primary')}>Add cash</button>
                <Link href={routes.newExpense(groupId)} className={buttonClasses('secondary')}>Add a cash expense</Link>
              </div>
            }
          />
        ) : (
          <CashActivity
            events={events}
            groupId={groupId}
            groupCurrency={group.currency}
            tripStart={group.startDate}
            walletId={walletId}
            shared={isShared ? { members: group.members, memberIds: group.memberIds } : undefined}
            onDeleted={onEntryDeleted}
          />
        )}
      </Card>

      <WalletSharing group={group} groupId={groupId} userId={user.uid} walletId={walletId} users={users} />

      <CashEntryModal
        mode={modal}
        onClose={closeModal}
        groupId={groupId}
        userId={user.uid}
        walletId={walletId}
        groupCurrency={group.currency}
        currencies={currencies}
        pockets={pockets}
        defaultCurrency={modalCurrency}
        tripStart={group.startDate}
        tripEnd={group.endDate}
        onTopupSaved={onTopupSaved}
      />
    </div>
  );
}
