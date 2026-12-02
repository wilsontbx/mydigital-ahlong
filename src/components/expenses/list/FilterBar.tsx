'use client';

import { useState, type ReactNode } from 'react';
import { format, parseISO } from 'date-fns';
import ScrollRow from '@/components/ui/ScrollRow';
import { paymentLabel, type ExpenseFilterState } from './useExpenseFilters';

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} className="chip focus-ring">
      {children}
    </button>
  );
}

function FilterSection({ title, children, scroll }: { title: string; children: ReactNode; scroll?: boolean }) {
  return (
    <div>
      <p className="text-[11px] font-medium text-fg-muted uppercase tracking-wider mb-1.5">{title}</p>
      {scroll ? <ScrollRow className="gap-1.5">{children}</ScrollRow> : <div className="flex flex-wrap gap-1.5">{children}</div>}
    </div>
  );
}

const iconBtn = 'shrink-0 h-9 min-w-9 px-2 flex items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors focus-ring';

interface Props {
  /** The list's heading, on the left of the search and filter buttons. */
  title: ReactNode;
  state: ExpenseFilterState;
  /** All expenses before filtering — for "Showing 3 of 20". */
  total: number;
  sortDir: 'asc' | 'desc';
  onSortDirChange: (dir: 'asc' | 'desc') => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Signed in: offer "Involves me". */
  canFilterMine: boolean;
}

/**
 * The list's heading with search and filter as icons beside it — search opens a field on tap, and
 * the filter panel also holds the order. Pills show what's on while the panel is closed.
 */
export default function FilterBar({ title, state, total, sortDir, onSortDirChange, open, onOpenChange, canFilterMine }: Props) {
  const { filters, set, toggle, clear, options, matching, count, isFiltering, pills, payerLabel } = state;
  const [searchOpen, setSearchOpen] = useState(false);
  const showSearch = searchOpen || filters.search !== '';
  const closeSearch = () => { set({ search: '' }); setSearchOpen(false); };
  const allPills = [
    ...(sortDir === 'asc' ? [{ key: 'sort', label: 'Oldest first', clear: () => onSortDirChange('desc') }] : []),
    ...pills,
  ];

  return (
    <div className="mb-2 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-fg">{title}</h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => (showSearch ? closeSearch() : setSearchOpen(true))}
            aria-label={showSearch ? 'Close search' : 'Search expenses'}
            aria-expanded={showSearch}
            className={`${iconBtn} ${showSearch ? 'bg-accent-soft text-accent' : 'text-fg-2 hover:bg-surface-hover'}`}
          >
            <svg className="h-4 w-4" aria-hidden fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => onOpenChange(!open)}
            aria-expanded={open}
            className={`${iconBtn} ${open || count > 0 || sortDir === 'asc' ? 'bg-accent-soft text-accent' : 'text-fg-2 hover:bg-surface-hover'}`}
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5h18M6 12h12M10 19h4" />
            </svg>
            <span>Filter</span>
            {count > 0 && (
              <span className="min-w-4 h-4 px-1 rounded-full bg-accent-solid text-on-accent text-[10px] leading-4 text-center">{count}</span>
            )}
          </button>
        </div>
      </div>

      {showSearch && (
        <div className="relative">
          <svg className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-fg-subtle" aria-hidden fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
          </svg>
          <input
            type="search"
            value={filters.search}
            onChange={(e) => set({ search: e.target.value })}
            onKeyDown={(e) => { if (e.key === 'Escape') closeSearch(); }}
            placeholder="Search expenses"
            aria-label="Search expenses"
            autoFocus={searchOpen}
            className="field h-10 !pl-9 !pr-9 text-sm"
          />
          {filters.search && (
            <button
              type="button"
              onClick={() => set({ search: '' })}
              aria-label="Clear search"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 h-7 w-7 flex items-center justify-center rounded-full text-fg-muted hover:text-fg"
            >
              ×
            </button>
          )}
        </div>
      )}

      {open && (
        <div className="rounded-xl bg-surface-muted border border-line p-3 space-y-3">
          <FilterSection title="Order">
            <Chip active={sortDir === 'desc'} onClick={() => onSortDirChange('desc')}>Newest first</Chip>
            <Chip active={sortDir === 'asc'} onClick={() => onSortDirChange('asc')}>Oldest first</Chip>
          </FilterSection>
          {canFilterMine && (
            <FilterSection title="Show">
              <Chip active={!filters.onlyMine} onClick={() => set({ onlyMine: false })}>All expenses</Chip>
              <Chip active={filters.onlyMine} onClick={() => set({ onlyMine: true })}>Involves me</Chip>
            </FilterSection>
          )}
          {options.categories.length > 1 && (
            <FilterSection title="Category">
              {options.categories.map((c) => (
                <Chip key={c} active={filters.category === c} onClick={() => toggle('category', c)}>{c}</Chip>
              ))}
            </FilterSection>
          )}
          {options.payers.length > 1 && (
            <FilterSection title="Paid by">
              {options.payers.map((uid) => (
                <Chip key={uid} active={filters.paidBy === uid} onClick={() => toggle('paidBy', uid)}>{payerLabel(uid)}</Chip>
              ))}
            </FilterSection>
          )}
          {options.payments.length > 1 && (
            <FilterSection title="Payment">
              {options.payments.map((p) => (
                <Chip key={p} active={filters.payment === p} onClick={() => toggle('payment', p)}>{paymentLabel(p)}</Chip>
              ))}
            </FilterSection>
          )}
          {options.dates.length > 1 && (
            <FilterSection title="Date" scroll>
              {options.dates.map((d) => (
                <Chip key={d} active={filters.date === d} onClick={() => toggle('date', d)}>{format(parseISO(d), 'EEE d MMM')}</Chip>
              ))}
            </FilterSection>
          )}
          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => { clear(); onSortDirChange('desc'); }}
              disabled={!isFiltering && sortDir === 'desc'}
              className="text-xs font-medium text-fg-muted hover:text-fg disabled:opacity-40"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="text-xs font-medium h-9 px-3.5 rounded-lg bg-accent-solid text-on-accent hover:bg-accent-solid-hover transition-colors"
            >
              Show {matching.length} {matching.length === 1 ? 'expense' : 'expenses'}
            </button>
          </div>
        </div>
      )}

      {!open && allPills.length > 0 && (
        <ScrollRow className="gap-1.5">
          {allPills.map((pill) => (
            <button key={pill.key} type="button" onClick={pill.clear} aria-label={`Remove ${pill.label}`} data-active="true" className="chip focus-ring">
              {pill.label}
              <span aria-hidden className="opacity-70">×</span>
            </button>
          ))}
        </ScrollRow>
      )}

      {isFiltering && !open && (
        <div className="flex items-center justify-between text-xs text-fg-muted">
          <span>Showing {matching.length} of {total}</span>
          <button type="button" onClick={() => { clear(); setSearchOpen(false); }} className="font-medium text-accent hover:underline">Clear all</button>
        </div>
      )}
    </div>
  );
}
