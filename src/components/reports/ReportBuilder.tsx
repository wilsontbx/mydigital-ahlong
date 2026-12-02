'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import ScrollRow from '@/components/ui/ScrollRow';
import { format, parseISO } from 'date-fns';
import toast from 'react-hot-toast';
import {
  EMPTY_FILTERS, GROUP_BY_OPTIONS, MEASURE_OPTIONS, PRESETS,
  buildRows, countActiveFilters, drillFilter, expensesToCsv, filterExpenses, isTimeGroup,
  type ChartKind, type ReportConfig, type ReportFilters, type ReportRow,
} from '@/lib/utils/reportEngine';
import { PAYMENT_STYLES } from '@/lib/utils/colors';
import { formatCurrency } from '@/lib/utils/currency';
import { useSavedReports } from '@/lib/hooks/useSavedReports';
import Avatar from '@/components/ui/Avatar';
import CategoryIcon from '@/components/ui/CategoryIcon';
import Select from '@/components/ui/Select';
import ReportChart, { formatMeasure } from './ReportChart';
import type { Expense, GroupMember } from '@/lib/types';
import { baseAmountOf } from '@/lib/utils/expenseMath';

interface Props {
  expenses: Expense[];
  groupId: string;
  groupName: string;
  members: Record<string, GroupMember>;
  memberIds: string[];
  currency: string;
  startDate?: string;
  endDate?: string;
  currentUserId?: string;
  /** Hide the "people" filter and person groupings (e.g. when the page is already showing one person). */
  singlePerson?: boolean;
  /** Called with the ids of expenses matching the current filters, so the page can list them. */
  onMatchChange?: (ids: Set<string>, filtering: boolean) => void;
}

const CHARTS: { value: ChartKind; label: string; icon: React.ReactNode }[] = [
  { value: 'bar', label: 'Columns', icon: <path strokeLinecap="round" strokeLinejoin="round" d="M6 20V10m6 10V4m6 16v-7" /> },
  { value: 'hbar', label: 'Rows', icon: <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h10M4 12h16M4 18h7" /> },
  { value: 'donut', label: 'Donut', icon: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3.5" /></> },
  { value: 'line', label: 'Line', icon: <path strokeLinecap="round" strokeLinejoin="round" d="M3 17l5-5 4 3 8-8" /> },
  { value: 'table', label: 'Table', icon: <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" /> },
];

const iconBtn = 'shrink-0 h-9 min-w-9 px-2 flex items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors focus-ring';

const DEFAULT_CONFIG: ReportConfig = { ...PRESETS[0].config, filters: EMPTY_FILTERS };

export default function ReportBuilder({
  expenses, groupId, groupName, members, memberIds, currency, startDate, endDate, currentUserId, singlePerson, onMatchChange,
}: Props) {
  const [config, setConfig] = useState<ReportConfig>(DEFAULT_CONFIG);
  const [activePreset, setActivePreset] = useState<string>(PRESETS[0].id);
  const [showFilters, setShowFilters] = useState(false);
  const [customising, setCustomising] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [naming, setNaming] = useState(false);
  const [reportName, setReportName] = useState('');
  const { reports: saved, save, remove } = useSavedReports(groupId);

  const { groupBy, measure, chart, filters } = config;
  const ctx = useMemo(
    () => ({ members, memberIds, currentUserId, startDate, endDate }),
    [members, memberIds, currentUserId, startDate, endDate]
  );
  const nameOf = (uid: string) => (uid === currentUserId ? 'You' : members[uid]?.displayName || 'Former member');

  const groupByOptions = singlePerson ? GROUP_BY_OPTIONS.filter((o) => o.value !== 'forWhom' && o.value !== 'paidBy') : GROUP_BY_OPTIONS;
  // Lines only make sense over time
  const chartAllowed = (c: ChartKind) => c !== 'line' || isTimeGroup(groupBy);

  const matched = useMemo(() => filterExpenses(expenses, filters), [expenses, filters]);
  const rows = useMemo(() => buildRows(matched, groupBy, measure, ctx), [matched, groupBy, measure, ctx]);
  const nonEmptyRows = rows.filter((r) => r.value > 0);
  const matchedTotal = matched.reduce((s, e) => s + baseAmountOf(e), 0);
  const filterCount = countActiveFilters(filters);
  const showSearch = searchOpen || filters.search !== '';

  // Options shown in the filter panel come from the data
  const options = useMemo(() => {
    const cats = new Set<string>();
    const pays = new Set<string>();
    expenses.forEach((e) => { cats.add(e.category); pays.add(e.paymentMethod || 'other'); });
    return { categories: [...cats].sort(), payments: [...pays] };
  }, [expenses]);

  useEffect(() => {
    onMatchChange?.(new Set(matched.map((e) => e.id || '')), filterCount > 0);
  }, [matched, filterCount, onMatchChange]);

  const update = (patch: Partial<ReportConfig>) => {
    setActivePreset('');
    setConfig((c) => {
      const next = { ...c, ...patch };
      if (!(next.chart !== 'line' || isTimeGroup(next.groupBy))) next.chart = 'bar';
      return next;
    });
  };
  const setFilters = (patch: Partial<ReportFilters>) => setConfig((c) => ({ ...c, filters: { ...c.filters, ...patch } }));
  const closeSearch = () => { setFilters({ search: '' }); setSearchOpen(false); };
  const toggleIn = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const applyPreset = (id: string) => {
    const p = PRESETS.find((x) => x.id === id);
    if (!p) return;
    setActivePreset(id);
    setConfig((c) => ({ ...p.config, filters: c.filters }));
  };

  const onSelectRow = (row: ReportRow) => {
    const next = drillFilter(groupBy, row.key, filters);
    if (!next) return;
    setConfig((c) => ({ ...c, filters: next }));
    toast.success(`Filtered to ${row.label}`, { id: 'drill' });
  };

  const handleSave = () => {
    const name = reportName.trim();
    if (!name) return;
    if (save(name, config)) {
      toast.success(`Saved “${name}”`);
      setNaming(false);
      setReportName('');
    } else {
      toast.error('Couldn’t save in this browser.');
    }
  };

  const handleExport = () => {
    const csv = expensesToCsv(matched, ctx, currency);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${groupName.replace(/[^\w-]+/g, '-').toLowerCase() || 'report'}-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Removable pills describing active filters
  const pills: { key: string; label: string; clear: () => void }[] = [
    ...(filters.search.trim() ? [{ key: 's', label: `“${filters.search.trim()}”`, clear: () => setFilters({ search: '' }) }] : []),
    ...(filters.from || filters.to
      ? [{
          key: 'd',
          label: filters.from === filters.to
            ? format(parseISO(filters.from), 'd MMM')
            : `${filters.from ? format(parseISO(filters.from), 'd MMM') : 'Start'} – ${filters.to ? format(parseISO(filters.to), 'd MMM') : 'end'}`,
          clear: () => setFilters({ from: '', to: '' }),
        }]
      : []),
    ...filters.categories.map((c) => ({ key: `c${c}`, label: c, clear: () => setFilters({ categories: filters.categories.filter((x) => x !== c) }) })),
    ...filters.people.map((p) => ({ key: `p${p}`, label: nameOf(p), clear: () => setFilters({ people: filters.people.filter((x) => x !== p) }) })),
    ...filters.payments.map((p) => ({ key: `m${p}`, label: PAYMENT_STYLES[p]?.label || p, clear: () => setFilters({ payments: filters.payments.filter((x) => x !== p) }) })),
    ...(filters.type !== 'all' ? [{ key: 't', label: filters.type === 'prepaid' ? 'Pre-paid' : 'Regular', clear: () => setFilters({ type: 'all' }) }] : []),
  ];

  const selectCls = '!py-2 text-sm font-medium';
  const uid = useId();

  return (
    <section className="surface overflow-hidden min-w-0">
      {/* Header — search and filter as icons, like the trip page's expense list */}
      <div className="px-4 sm:px-5 pt-4 sm:pt-5 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-fg">Breakdown</h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => (showSearch ? closeSearch() : setSearchOpen(true))}
            aria-label={showSearch ? 'Close search' : 'Search expenses in this report'}
            aria-expanded={showSearch}
            className={`${iconBtn} ${showSearch ? 'bg-accent-soft text-accent' : 'text-fg-2 hover:bg-surface-hover'}`}
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
            </svg>
          </button>
          <button
            type="button"
            aria-expanded={showFilters}
            onClick={() => setShowFilters((v) => !v)}
            className={`${iconBtn} ${showFilters || filterCount > 0 ? 'bg-accent-soft text-accent' : 'text-fg-2 hover:bg-surface-hover'}`}
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 5h18M6 12h12M10 19h4" />
            </svg>
            Filter
            {filterCount > 0 && <span className="min-w-5 h-5 px-1 rounded-full bg-accent-solid text-on-accent text-[11px] leading-5 text-center">{filterCount}</span>}
          </button>
        </div>
      </div>

      {showSearch && (
        <div className="px-4 sm:px-5 mt-2">
          <input
            type="search"
            value={filters.search}
            onChange={(e) => setFilters({ search: e.target.value })}
            onKeyDown={(e) => { if (e.key === 'Escape') closeSearch(); }}
            placeholder="Search, e.g. grab, hotel, dinner"
            aria-label="Search expenses in this report"
            autoFocus
            className="field !py-2 text-sm"
          />
        </div>
      )}

      {/* Presets, saved views, and "Customise" for picking your own */}
      <div className="mt-3">
        <ScrollRow edge="card" className="gap-2" role="group" aria-label="Report views">
          {PRESETS.filter((p) => !singlePerson || (p.config.groupBy !== 'forWhom' && p.config.groupBy !== 'paidBy')).map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={activePreset === p.id}
              onClick={() => applyPreset(p.id)}
              className="chip !text-sm focus-ring"
            >
              {p.name}
            </button>
          ))}
          {saved.map((r) => (
            <span key={r.id} className="inline-flex shrink-0">
              <button
                type="button"
                aria-pressed={activePreset === r.id}
                onClick={() => { setActivePreset(r.id); setConfig(r.config); }}
                className="chip !text-sm !rounded-r-none !border-r-0 focus-ring"
              >
                <span aria-hidden>★</span> {r.name}
              </button>
              <button
                type="button"
                onClick={() => remove(r.id)}
                aria-label={`Delete saved view ${r.name}`}
                className="chip !rounded-l-none !px-2 focus-ring"
              >
                ×
              </button>
            </span>
          ))}
          <button
            type="button"
            aria-pressed={activePreset === ''}
            aria-expanded={customising}
            onClick={() => setCustomising((v) => !v)}
            className="chip !text-sm focus-ring"
          >
            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h10m4 0h2M4 17h4m4 0h8M16 5v4M10 15v4" />
            </svg>
            Customise
          </button>
        </ScrollRow>
      </div>

      <div className="px-4 sm:px-5 mt-3 space-y-3 empty:hidden">
        {/* Customise: what to add up, how to group it, and the chart */}
        {customising && (
          <div className="rounded-2xl bg-surface-muted p-3 sm:p-4 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor={`${uid}-measure`} className="block text-xs font-medium text-fg-muted mb-1">Show</label>
                <Select id={`${uid}-measure`} value={measure} onChange={(v) => update({ measure: v })} options={MEASURE_OPTIONS} className={selectCls} />
              </div>
              <div>
                <label htmlFor={`${uid}-groupby`} className="block text-xs font-medium text-fg-muted mb-1">Grouped by</label>
                <Select id={`${uid}-groupby`} value={groupBy} onChange={(v) => update({ groupBy: v })} options={groupByOptions} className={selectCls} />
              </div>
            </div>

            <div className="grid grid-cols-5 gap-1 p-1 rounded-xl bg-surface" role="group" aria-label="Chart type">
              {CHARTS.map((c) => {
                const allowed = chartAllowed(c.value);
                return (
                  <button
                    key={c.value}
                    type="button"
                    aria-pressed={chart === c.value}
                    disabled={!allowed}
                    onClick={() => update({ chart: c.value })}
                    title={allowed ? c.label : `${c.label} works when grouped by day or week`}
                    aria-label={c.label}
                    className={`h-8 flex items-center justify-center rounded-lg transition-colors focus-ring disabled:opacity-30 ${
                      chart === c.value ? 'bg-accent-soft text-accent' : 'text-fg-muted hover:text-fg'
                    }`}
                  >
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>{c.icon}</svg>
                  </button>
                );
              })}
            </div>

            {naming ? (
              <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); handleSave(); }}>
                <input
                  value={reportName}
                  onChange={(e) => setReportName(e.target.value)}
                  placeholder="Name it, e.g. Food in week 1"
                  aria-label="View name"
                  maxLength={40}
                  autoFocus
                  className="field !py-2 text-sm"
                />
                <button type="submit" disabled={!reportName.trim()} className="shrink-0 h-9 px-3 rounded-lg bg-accent-solid text-on-accent text-sm font-semibold disabled:opacity-50 focus-ring">
                  Save
                </button>
              </form>
            ) : (
              <div className="flex justify-between">
                <button type="button" onClick={() => setNaming(true)} className="text-sm font-semibold text-accent hover:underline">
                  Save this view
                </button>
                <button type="button" onClick={() => setCustomising(false)} className="h-9 px-4 rounded-lg bg-accent-solid text-on-accent text-sm font-semibold focus-ring">
                  Done
                </button>
              </div>
            )}
          </div>
        )}

        {/* Filter panel */}
        {showFilters && (
          <div className="rounded-2xl bg-surface-muted p-3 sm:p-4 space-y-4">
            <div>
              <p className="text-xs font-medium text-fg-muted mb-1.5">Dates</p>
              <div className="grid grid-cols-2 gap-2">
                <input type="date" aria-label="From date" value={filters.from} min={startDate} max={filters.to || endDate} onChange={(e) => setFilters({ from: e.target.value })} className="field !py-2 text-sm" />
                <input type="date" aria-label="To date" value={filters.to} min={filters.from || startDate} max={endDate} onChange={(e) => setFilters({ to: e.target.value })} className="field !py-2 text-sm" />
              </div>
            </div>

            {options.categories.length > 1 && (
              <div>
                <p className="text-xs font-medium text-fg-muted mb-1.5">Categories</p>
                <div className="flex flex-wrap gap-1.5">
                  {options.categories.map((c) => (
                    <button key={c} type="button" aria-pressed={filters.categories.includes(c)} onClick={() => setFilters({ categories: toggleIn(filters.categories, c) })} className="chip !py-1 !pl-1 focus-ring">
                      <CategoryIcon category={c} size="sm" /> {c}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {!singlePerson && (
              <div>
                <p className="text-xs font-medium text-fg-muted mb-1.5">People involved</p>
                <div className="flex flex-wrap gap-1.5">
                  {memberIds.map((uid) => (
                    <button key={uid} type="button" aria-pressed={filters.people.includes(uid)} onClick={() => setFilters({ people: toggleIn(filters.people, uid) })} className="chip !py-1 !pl-1 focus-ring">
                      <Avatar uid={uid} name={members[uid]?.displayName || '?'} memberIds={memberIds} size="sm" /> {nameOf(uid)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {options.payments.length > 1 && (
              <div>
                <p className="text-xs font-medium text-fg-muted mb-1.5">Paid with</p>
                <div className="flex flex-wrap gap-1.5">
                  {options.payments.map((p) => (
                    <button key={p} type="button" aria-pressed={filters.payments.includes(p)} onClick={() => setFilters({ payments: toggleIn(filters.payments, p) })} className="chip focus-ring">
                      <span aria-hidden>{PAYMENT_STYLES[p]?.icon}</span> {PAYMENT_STYLES[p]?.label || p}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <p className="text-xs font-medium text-fg-muted mb-1.5">Type</p>
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'regular', 'prepaid'] as const).map((t) => (
                  <button key={t} type="button" aria-pressed={filters.type === t} onClick={() => setFilters({ type: t })} className="chip focus-ring">
                    {t === 'all' ? 'All' : t === 'regular' ? 'Regular' : 'Pre-paid'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-between pt-1">
              <button type="button" onClick={() => setFilters(EMPTY_FILTERS)} disabled={filterCount === 0} className="text-sm font-semibold text-fg-muted hover:text-fg disabled:opacity-40">
                Clear filters
              </button>
              <button type="button" onClick={() => setShowFilters(false)} className="h-9 px-4 rounded-lg bg-accent-solid text-on-accent text-sm font-semibold focus-ring">
                Done
              </button>
            </div>
          </div>
        )}

        {pills.length > 0 && !showFilters && (
          <div className="flex flex-wrap gap-1.5">
            {pills.map((p) => (
              <button key={p.key} type="button" onClick={p.clear} data-active="true" aria-label={`Remove filter ${p.label}`} className="chip focus-ring">
                {p.label} <span aria-hidden className="opacity-70">×</span>
              </button>
            ))}
            <button type="button" onClick={() => setFilters(EMPTY_FILTERS)} className="text-xs font-semibold text-accent hover:underline px-1">
              Clear all
            </button>
          </div>
        )}
      </div>

      {/* Result */}
      <div className="px-4 sm:px-5 pt-1 pb-4">
        {/* Unfiltered, the count and total are already in the page header */}
        <p className={filterCount > 0 ? 'mt-3 text-sm text-fg-muted' : 'sr-only'} aria-live="polite">
          <span className="font-semibold text-fg">{matched.length}</span> of {expenses.length} {expenses.length === 1 ? 'expense' : 'expenses'}
          {' · '}
          <span className="font-semibold text-fg tabular-nums">{formatCurrency(matchedTotal, currency)}</span>
          {` of ${formatCurrency(expenses.reduce((s, e) => s + baseAmountOf(e), 0), currency)}`}
        </p>

        {nonEmptyRows.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-3xl mb-2" aria-hidden>🔎</p>
            <p className="text-sm font-medium text-fg">Nothing matches</p>
            <p className="text-xs text-fg-muted mt-0.5">Try a different search or clear some filters.</p>
          </div>
        ) : (
          <>
            <div className="mt-3">
              <ReportChart rows={rows} chart={chart} measure={measure} currency={currency} onSelect={onSelectRow} />
            </div>

            {/* Breakdown list — also the "table" view. Tap to drill in. */}
            <ul className={`${chart === 'table' ? 'mt-3' : 'mt-4'} divide-y divide-line`}>
              {(chart === 'table' || !isTimeGroup(groupBy) ? nonEmptyRows : [...nonEmptyRows].sort((a, b) => b.value - a.value).slice(0, 5)).map((r) => {
                const share = measure === 'total' && matchedTotal > 0 ? Math.round((r.total / matchedTotal) * 100) : null;
                return (
                  <li key={r.key}>
                    <button
                      type="button"
                      onClick={() => onSelectRow(r)}
                      className="w-full flex items-center gap-3 py-2 text-left rounded-lg hover:bg-surface-hover transition-colors focus-ring"
                    >
                      <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: r.color }} aria-hidden />
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-medium text-fg truncate">{r.label}</span>
                        <span className="mt-1 block h-1.5 rounded-full bg-surface-muted overflow-hidden">
                          <span
                            className="block h-full rounded-full"
                            style={{ width: `${Math.max(2, (r.value / Math.max(...nonEmptyRows.map((x) => x.value))) * 100)}%`, backgroundColor: r.color }}
                          />
                        </span>
                      </span>
                      <span className="text-right shrink-0">
                        <span className="block text-sm font-semibold text-fg tabular-nums">{formatMeasure(r.value, measure, currency)}</span>
                        <span className="block text-[11px] text-fg-muted tabular-nums">
                          {share !== null ? `${share}% · ` : ''}{r.count} {r.count === 1 ? 'item' : 'items'}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {chart !== 'table' && isTimeGroup(groupBy) && nonEmptyRows.length > 5 && (
              <p className="mt-2 text-xs text-fg-muted">Showing the top 5. Switch to table view to see every {groupBy}.</p>
            )}
          </>
        )}

        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={handleExport}
            disabled={matched.length === 0}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-muted hover:text-fg disabled:opacity-40 rounded-md focus-ring"
            title="Download the matching expenses as a spreadsheet (CSV)"
          >
            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v11m0 0l-4-4m4 4l4-4M5 20h14" />
            </svg>
            Download CSV
          </button>
        </div>
      </div>
    </section>
  );
}
