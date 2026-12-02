'use client';

import { eachDayOfInterval, format, parseISO } from 'date-fns';
import ScrollRow from './ScrollRow';
import { todayISO } from '@/lib/utils/dateFormat';

interface TripDayPickerProps {
  /** Trip start and end, yyyy-MM-dd. */
  start: string;
  end: string;
  /** Selected days (yyyy-MM-dd). One for single-day pickers. */
  selected: string[];
  /** Called with the tapped day; the parent decides whether that toggles or replaces. */
  onSelect: (day: string) => void;
  /** Adds a leading "None" chip, pressed while nothing is selected. */
  onNone?: () => void;
  'aria-label'?: string;
}

const chipCls = 'chip !rounded-xl !flex-col !gap-0 w-14 !px-0 !py-2 focus-ring';

/** One chip per trip day ("Mon 1 Mar"), scrolling sideways and keeping the selected day in view. */
export default function TripDayPicker({ start, end, selected, onSelect, onNone, 'aria-label': ariaLabel }: TripDayPickerProps) {
  return (
    <ScrollRow className="gap-2" role="group" aria-label={ariaLabel}>
      {onNone && (
        <button type="button" aria-pressed={selected.length === 0} onClick={onNone} className={chipCls}>
          <span className="text-[10px] uppercase opacity-70">&nbsp;</span>
          <span className="text-sm font-bold">—</span>
          <span className="text-[10px] opacity-70">None</span>
        </button>
      )}
      {eachDayOfInterval({ start: parseISO(start), end: parseISO(end) }).map((day) => {
        const dayStr = format(day, 'yyyy-MM-dd');
        return (
          <button
            key={dayStr}
            type="button"
            aria-pressed={selected.includes(dayStr)}
            aria-label={format(day, 'EEEE d MMMM')}
            onClick={() => onSelect(dayStr)}
            className={chipCls}
          >
            <span className="text-[10px] uppercase opacity-70">{format(day, 'EEE')}</span>
            <span className="text-base font-bold">{format(day, 'd')}</span>
            <span className="text-[10px] opacity-70">{format(day, 'MMM')}</span>
          </button>
        );
      })}
    </ScrollRow>
  );
}

/** Today if it falls within the trip, otherwise the trip's first day. */
export function defaultTripDay(start: string, end: string): string {
  const today = todayISO();
  return today >= start && today <= end ? today : start;
}
