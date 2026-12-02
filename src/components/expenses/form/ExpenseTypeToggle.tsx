import type { ExpenseType } from '@/lib/types';

const EXPENSE_TYPES: { value: ExpenseType; label: string; desc: string }[] = [
  { value: 'regular', label: 'On a trip day', desc: 'Spent on the day' },
  { value: 'prepaid', label: 'Pre-paid', desc: 'Booked in advance, e.g. flights' },
];

/** Regular vs pre-paid — part of "When?", since a pre-paid cost was booked before the trip. */
export default function ExpenseTypeToggle({ value, onChange }: { value: ExpenseType; onChange: (value: ExpenseType) => void }) {
  return (
    <div className="inline-grid grid-cols-2 gap-1 p-1 rounded-xl bg-surface-muted" role="group" aria-label="Expense type">
      {EXPENSE_TYPES.map((t) => {
        const active = value === t.value;
        return (
          <button
            key={t.value}
            type="button"
            aria-pressed={active}
            title={t.desc}
            onClick={() => onChange(t.value)}
            className={`h-8 px-3 rounded-lg text-xs font-semibold transition-colors focus-ring ${
              active ? 'bg-surface text-fg shadow-sm' : 'text-fg-muted hover:text-fg'
            }`}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
