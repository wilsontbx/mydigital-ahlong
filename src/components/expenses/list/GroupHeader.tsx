import type { ReactNode } from 'react';

interface Props {
  open: boolean;
  onToggle: () => void;
  /** While filtering every group stays open, so the header can't collapse. */
  disabled: boolean;
  title: ReactNode;
  meta?: string;
  total: string;
  tone?: 'gray' | 'blue';
}

/** A collapsible header for a day (or the pre-paid section) in the expense list. */
export default function GroupHeader({ open, onToggle, disabled, title, meta, total, tone = 'gray' }: Props) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      aria-expanded={open}
      className={`flex items-center justify-between gap-2 bleed px-2 py-2 mt-1 rounded-lg text-left transition-colors enabled:hover:bg-surface-hover focus-ring ${
        tone === 'blue' ? 'text-info' : 'text-fg'
      }`}
    >
      <span className="flex items-center gap-1.5 min-w-0">
        {!disabled && (
          <svg className={`h-3.5 w-3.5 shrink-0 text-fg-muted transition-transform ${open ? '' : '-rotate-90'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        )}
        <span className="truncate text-sm font-semibold">{title}</span>
        {meta && <span className="text-[11px] text-fg-muted shrink-0">{meta}</span>}
      </span>
      <span className="shrink-0 tabular-nums text-xs font-medium text-fg-muted">{total}</span>
    </button>
  );
}
