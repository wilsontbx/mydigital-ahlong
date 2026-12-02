import Link from 'next/link';

interface Props {
  title: string;
  total: string;
  /** Add an expense already set to this day — handy for catching up on yesterday. */
  addHref?: string;
}

/** A day's heading in the expense list: the day, what was spent, and a + for that day. */
export default function DayHeader({ title, total, addHref }: Props) {
  return (
    <div className="flex items-center justify-between gap-2 pt-3 pb-1">
      <h3 className="text-sm font-semibold text-fg truncate">{title}</h3>
      <span className="flex items-center gap-1.5 shrink-0">
        <span className="text-xs font-medium text-fg-muted tabular-nums">{total}</span>
        {addHref && (
          <Link
            href={addHref}
            aria-label={`Add expense on ${title}`}
            title="Add expense on this day"
            className="-mr-1.5 h-8 w-8 rounded-full inline-flex items-center justify-center text-fg-muted hover:text-accent hover:bg-accent-soft transition-colors focus-ring"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
          </Link>
        )}
      </span>
    </div>
  );
}
