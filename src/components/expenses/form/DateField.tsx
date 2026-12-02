import type { ReactNode } from 'react';
import TripDayPicker from '@/components/ui/TripDayPicker';
import { tripDayLabel } from '@/lib/utils/dateFormat';
import { labelCls } from './styles';

interface Props {
  tripStart?: string;
  tripEnd?: string;
  dates: string[];
  /** Regular expenses need a day; pre-paid ones may have none. */
  required: boolean;
  onToggleDay: (day: string) => void;
  onSetDates: (dates: string[]) => void;
  /** Off: a tap replaces the day. On: taps add/remove days to spread one cost. */
  multiDay: boolean;
  onMultiDayChange: (on: boolean) => void;
  /** Shown under the heading — the trip-day / pre-paid switch. */
  typeToggle?: ReactNode;
  /** Show the one chosen day as a line ("Day 10 · Today · Change") instead of the full picker. */
  collapsed?: boolean;
  onExpand?: () => void;
}

/** "When?" — trip days to tap (several spread one cost), or a date field when there are no trip dates. */
export default function DateField({ tripStart, tripEnd, dates, required, onToggleDay, onSetDates, multiDay, onMultiDayChange, typeToggle, collapsed = false, onExpand }: Props) {
  const label = required ? 'When?' : 'When? (optional)';

  // The usual case — one day, already right (today, or the day you tapped + on) — as one line
  if (collapsed && tripStart && tripEnd && dates.length === 1) {
    return (
      <div>
        <button
          type="button"
          onClick={onExpand}
          aria-label={`When: ${tripDayLabel(dates[0], tripStart)}. Change`}
          className="w-full flex items-center gap-3 rounded-xl border border-line-strong bg-surface px-3 py-2.5 text-left hover:bg-surface-hover transition-colors focus-ring"
        >
          <svg className="h-5 w-5 shrink-0 text-fg-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          <span className="flex-1 min-w-0 text-sm font-semibold text-fg truncate">{tripDayLabel(dates[0], tripStart)}</span>
          <span className="shrink-0 text-xs font-semibold text-accent">Change</span>
        </button>
      </div>
    );
  }

  if (tripStart && tripEnd) {
    return (
      <fieldset>
        <legend className={labelCls}>
          {label}
          {dates.length > 1 && <span className="ml-1 font-normal text-fg-muted">· {dates.length} days</span>}
        </legend>
        {typeToggle && <div className="mb-2">{typeToggle}</div>}
        <TripDayPicker start={tripStart} end={tripEnd} selected={dates} onSelect={onToggleDay} onNone={required ? undefined : () => onSetDates([])} />
        <div className="mt-1 flex items-baseline justify-between gap-3 text-xs">
          <span className="text-fg-muted">
            {multiDay ? 'Tap each day this cost covers, like a 3-night stay.' : ''}
          </span>
          <button
            type="button"
            onClick={() => onMultiDayChange(!multiDay)}
            aria-pressed={multiDay}
            className="shrink-0 font-semibold text-accent hover:underline focus-ring rounded"
          >
            {multiDay ? 'Just one day' : '+ Spread over several days'}
          </button>
        </div>
      </fieldset>
    );
  }

  return (
    <div>
      <label htmlFor="expense-date" className={labelCls}>{label}</label>
      {typeToggle && <div className="mb-2">{typeToggle}</div>}
      <input
        id="expense-date"
        type="date"
        value={dates[0] || ''}
        onChange={(e) => onSetDates(e.target.value ? [e.target.value] : [])}
        required={required}
        className="field"
      />
    </div>
  );
}
