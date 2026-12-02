import { type ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  className?: string;
  /** Optional heading row. `action` sits on the right (e.g. a small button). */
  title?: ReactNode;
  action?: ReactNode;
  padding?: 'sm' | 'md';
}

/** For a form page's card: the card only from `sm` up; on phones the form uses the full width. */
export const flushOnPhone = 'max-sm:!p-0 max-sm:!border-0 max-sm:!bg-transparent max-sm:!shadow-none';

/** The one panel style used across the app. */
export default function Card({ children, className = '', title, action, padding = 'md' }: CardProps) {
  return (
    <section
      className={`surface min-w-0 ${
        padding === 'sm' ? 'p-4' : 'p-4 sm:p-5'
      } ${className}`}
    >
      {(title || action) && (
        <div className="flex items-center justify-between gap-3 mb-3">
          {title && <h2 className="text-sm font-semibold text-fg">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
