import { differenceInCalendarDays, format, formatDistanceToNow, parseISO } from 'date-fns';
import { Timestamp } from 'firebase/firestore';

export function timeAgo(timestamp: Timestamp | Date): string {
  const date = timestamp instanceof Date ? timestamp : timestamp.toDate();
  return formatDistanceToNow(date, { addSuffix: true });
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDateShort(dates: string[]): string {
  if (dates.length === 0) return '';

  const parsed = dates
    .map((d) => {
      const [, m, day] = d.split('-');
      return { month: parseInt(m, 10), day: parseInt(day, 10) };
    })
    .sort((a, b) => a.month - b.month || a.day - b.day);

  // Group by month
  const byMonth: Record<number, number[]> = {};
  parsed.forEach(({ month, day }) => {
    if (!byMonth[month]) byMonth[month] = [];
    byMonth[month].push(day);
  });

  const parts: string[] = [];
  for (const [month, days] of Object.entries(byMonth)) {
    const mon = MONTHS[parseInt(month, 10) - 1];
    // Collapse consecutive days into ranges
    const ranges: string[] = [];
    let start = days[0];
    let end = days[0];
    for (let i = 1; i < days.length; i++) {
      if (days[i] === end + 1) {
        end = days[i];
      } else {
        ranges.push(start === end ? `${start}` : `${start}-${end}`);
        start = days[i];
        end = days[i];
      }
    }
    ranges.push(start === end ? `${start}` : `${start}-${end}`);
    parts.push(`${ranges.join(', ')} ${mon}`);
  }

  return parts.join(', ');
}

/** "12 – 18 Mar 2026", "28 Mar – 3 Apr 2026", "30 Dec 2025 – 2 Jan 2026". Inputs are yyyy-MM-dd. */
export function formatDateRange(start?: string, end?: string): string {
  if (!start || !end) return '';
  const [sy, sm, sd] = start.split('-').map(Number);
  const [ey, em, ed] = end.split('-').map(Number);
  if ([sy, sm, sd, ey, em, ed].some((n) => !n)) return `${start} – ${end}`;
  const mon = (m: number) => MONTHS[m - 1];
  if (sy !== ey) return `${sd} ${mon(sm)} ${sy} – ${ed} ${mon(em)} ${ey}`;
  if (sm !== em) return `${sd} ${mon(sm)} – ${ed} ${mon(em)} ${ey}`;
  if (sd === ed) return `${sd} ${mon(sm)} ${sy}`;
  return `${sd} – ${ed} ${mon(sm)} ${sy}`;
}

/** Today as yyyy-MM-dd in the device's time zone — the format expense and cash dates use. */
export const todayISO = () => format(new Date(), 'yyyy-MM-dd');

/** "Today", "Yesterday", or "Day 3 · Sat 14 Mar" on a trip, else "Sat, 14 Mar 2026". Key is yyyy-MM-dd. */
export function tripDayLabel(key: string, tripStart?: string, now: Date = new Date()): string {
  const day = parseISO(key);
  const diff = differenceInCalendarDays(now, day);
  const tripDay = tripStart ? differenceInCalendarDays(day, parseISO(tripStart)) + 1 : 0;
  const prefix = tripDay >= 1 ? `Day ${tripDay} · ` : '';
  if (diff === 0) return `${prefix}Today`;
  if (diff === 1) return `${prefix}Yesterday`;
  return `${prefix}${format(day, tripDay >= 1 || day.getFullYear() === now.getFullYear() ? 'EEE d MMM' : 'EEE, d MMM yyyy')}`;
}
