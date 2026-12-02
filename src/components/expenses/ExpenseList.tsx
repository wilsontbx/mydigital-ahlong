'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { formatCurrency } from '@/lib/utils/currency';
import { groupExpensesByDay } from '@/lib/utils/expenseList';
import type { Expense, GroupMember } from '@/lib/types';
import ScrollRow from '@/components/ui/ScrollRow';
import ExpenseItem from './ExpenseItem';
import FilterBar from './list/FilterBar';
import GroupHeader from './list/GroupHeader';
import DayHeader from './list/DayHeader';
import { routes } from '@/lib/routes';
import SummaryBar from './list/SummaryBar';
import { useExpenseFilters } from './list/useExpenseFilters';

interface ExpenseListProps {
  expenses: Expense[];
  members: Record<string, GroupMember>;
  /** Group member order, for consistent avatar colours. */
  memberIds?: string[];
  /** Trip start (yyyy-MM-dd) — day headers then read "Day 3 · Sat 14 Mar". */
  tripStart?: string;
  currency: string;
  groupId: string;
  currentUserId?: string;
}

const countLabel = (n: number) => `${n} ${n === 1 ? 'item' : 'items'}`;
const PREPAID = 'prepaid';
const sectionId = (key: string) => `expenses-${key}`;
/** Fallback for the height of the navbar + sticky day strip, before the strip is measured. */
const STICKY_FALLBACK = 112;

/**
 * How far down the screen content is hidden by the navbar and the sticky day strip — measured,
 * since the navbar grows by the iPhone's top safe area when the app runs full screen.
 */
function stickyOffset(strip: HTMLElement | null) {
  if (!strip) return STICKY_FALLBACK;
  const top = parseFloat(getComputedStyle(strip).top) || 0;
  return top + strip.offsetHeight;
}

/** Short label for the day strip: "Day 3", "Today", or "14 Mar" when there are no trip dates. */
function chipLabel(dateKey: string, label: string, tripStart?: string) {
  if (dateKey === 'unknown') return 'No date';
  const first = label.split(' · ')[0];
  return tripStart || first === 'Today' || first === 'Yesterday' ? first : format(parseISO(dateKey), 'd MMM');
}

/**
 * A group's expenses: heading with search and filter, then days (newest first by default) and a
 * collapsed pre-paid section. A sticky strip of days lets you jump around a long trip on a phone.
 * Filtering and grouping are pure functions (lib/utils/expenseList); this component holds what's open.
 */
export default function ExpenseList({ expenses: allExpenses, members, memberIds, tripStart, currency, groupId, currentUserId }: ExpenseListProps) {
  const filterState = useExpenseFilters(allExpenses, members, currentUserId);
  const { matching: expenses, isFiltering } = filterState;
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [showFilters, setShowFilters] = useState(false);
  // Pre-paid starts collapsed: it's booked once and rarely checked mid-trip. Days are always open —
  // the day strip is how you get around them.
  const [prepaidOpenState, setPrepaidOpen] = useState(false);
  // One expense open at a time, so the list doesn't fill up with open rows
  const [openId, setOpenId] = useState<string | null>(null);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const stripRef = useRef<HTMLElement>(null);

  const { prepaidExpenses, grouped, summary } = useMemo(
    () => groupExpensesByDay(expenses, { currentUserId, sortDir, tripStart }),
    [expenses, currentUserId, sortDir, tripStart]
  );

  // While searching/filtering, show every match — a collapsed section would hide results
  const prepaidOpen = isFiltering || prepaidOpenState;

  // Sections in screen order, for the day strip
  const sections = useMemo(() => {
    const days = grouped.map((g) => ({ key: g.dateKey, label: chipLabel(g.dateKey, g.label, tripStart) }));
    const prepaid = prepaidExpenses.length > 0 ? [{ key: PREPAID, label: 'Pre-paid' }] : [];
    return sortDir === 'desc' ? [...days, ...prepaid] : [...prepaid, ...days];
  }, [grouped, prepaidExpenses.length, sortDir, tripStart]);
  const showStrip = !isFiltering && sections.length > 2;

  const jumpTo = (key: string) => {
    if (key === PREPAID) setPrepaidOpen(true);
    setActiveKey(key);
    // Wait a frame so pre-paid has opened before measuring where it is
    requestAnimationFrame(() => {
      const el = document.getElementById(sectionId(key));
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY - stickyOffset(stripRef.current);
      window.scrollTo({ top, behavior: 'smooth' });
    });
  };

  // Highlight the day you've scrolled to: the last section whose top has passed the sticky strip
  const updateActive = useCallback(() => {
    let current: string | null = null;
    const offset = stickyOffset(stripRef.current);
    for (const s of sections) {
      const el = document.getElementById(sectionId(s.key));
      if (el && el.getBoundingClientRect().top <= offset + 8) current = s.key;
    }
    setActiveKey(current ?? sections[0]?.key ?? null);
  }, [sections]);

  useEffect(() => {
    if (!showStrip) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(updateActive);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(frame); };
  }, [showStrip, updateActive]);

  const item = (expense: Expense, showDate = false) => (
    <ExpenseItem
      key={expense.id}
      expense={expense}
      members={members}
      memberIds={memberIds}
      currency={currency}
      groupId={groupId}
      currentUserId={currentUserId}
      showDate={showDate}
      expanded={openId === expense.id}
      onToggle={() => setOpenId((prev) => (prev === expense.id ? null : expense.id ?? null))}
    />
  );

  const prepaidSection = prepaidExpenses.length > 0 && (
    <div id={sectionId(PREPAID)}>
      <GroupHeader
        tone="blue"
        open={prepaidOpen}
        onToggle={() => setPrepaidOpen(!prepaidOpen)}
        disabled={isFiltering}
        title="Pre-paid"
        meta={countLabel(prepaidExpenses.length)}
        total={formatCurrency(summary.prepaidTotal, currency)}
      />
      {prepaidOpen && <div className="divide-y divide-line">{prepaidExpenses.map((e) => item(e, true))}</div>}
    </div>
  );

  const daySections = grouped.map((group) => (
    <div key={group.dateKey} id={sectionId(group.dateKey)}>
      <DayHeader
        title={group.label}
        total={formatCurrency(group.total, currency)}
        addHref={group.dateKey === 'unknown' ? undefined : routes.newExpense(groupId, group.dateKey)}
      />
      <div className="divide-y divide-line">{group.expenses.map((e) => item(e))}</div>
    </div>
  ));

  return (
    <div>
      <FilterBar
        title={<>Expenses <span className="ml-1 text-xs font-normal text-fg-muted">{allExpenses.length}</span></>}
        state={filterState}
        total={allExpenses.length}
        sortDir={sortDir}
        onSortDirChange={setSortDir}
        open={showFilters}
        onOpenChange={setShowFilters}
        canFilterMine={!!currentUserId}
      />

      {showStrip && (
        <nav
          ref={stripRef}
          aria-label="Jump to day"
          className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-20 -mx-4 sm:-mx-5 mb-2 border-b border-line bg-surface/95 backdrop-blur py-2"
        >
          <ScrollRow edge="card" className="gap-1.5">
            {sections.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => jumpTo(s.key)}
                aria-current={activeKey === s.key ? 'true' : undefined}
                data-active={activeKey === s.key ? 'true' : undefined}
                className="chip focus-ring"
              >
                {s.label}
              </button>
            ))}
          </ScrollRow>
        </nav>
      )}

      {expenses.length === 0 && (
        <p className="text-sm text-center text-fg-muted py-8">Nothing matches. Try a different search or clear the filters.</p>
      )}

      {/* The trip's totals are in the header; here they only add something for a filtered view */}
      {(isFiltering || summary.pending > 0) && expenses.length > 0 && (
        <SummaryBar summary={summary} currency={currency} signedIn={!!currentUserId} pendingOnly={!isFiltering} />
      )}

      {/* Newest-first puts today's spending on top and pre-paid (booked before the trip) at the
          bottom; oldest-first reads chronologically. */}
      <div className="space-y-2">
        {sortDir === 'desc' ? <>{daySections}{prepaidSection}</> : <>{prepaidSection}{daySections}</>}
      </div>
    </div>
  );
}
