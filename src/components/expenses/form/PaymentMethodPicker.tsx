'use client';

import { useState } from 'react';
import { PAYMENT_STYLES } from '@/lib/utils/colors';
import type { PaymentMethod } from '@/lib/types';

/** Card and cash cover most trips; the rest wait behind "More". */
const MAIN: PaymentMethod[] = ['card', 'cash'];

/**
 * How you paid, as a switch at the top of the amount box: it's picked before the amount because
 * it decides the currency (cash can be foreign; cards are charged in the trip's currency).
 */
export default function PaymentMethodPicker({ value, onChange }: { value: PaymentMethod; onChange: (m: PaymentMethod) => void }) {
  const [showAll, setShowAll] = useState(false);
  const all = Object.keys(PAYMENT_STYLES) as PaymentMethod[];
  // Always show the current choice, even when it's one of the less common ones
  const shown = showAll ? all : all.filter((m) => MAIN.includes(m) || m === value);

  return (
    <div role="group" aria-label="Paid with" className="flex flex-wrap items-center justify-center gap-1">
      <div className="inline-flex flex-wrap justify-center gap-1 p-1 rounded-xl bg-surface/70">
        {shown.map((m) => {
          const active = value === m;
          return (
            <button
              key={m}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(m)}
              className={`h-8 px-3 rounded-lg text-sm font-semibold inline-flex items-center gap-1.5 transition-colors focus-ring ${
                active ? 'bg-surface text-fg shadow-sm' : 'text-fg-muted hover:text-fg'
              }`}
            >
              <span aria-hidden>{PAYMENT_STYLES[m].icon}</span> {PAYMENT_STYLES[m].label}
            </button>
          );
        })}
      </div>
      {!showAll && shown.length < all.length && (
        <button type="button" onClick={() => setShowAll(true)} className="h-8 px-2 text-xs font-semibold text-fg-muted hover:text-fg focus-ring rounded-lg">
          More…
        </button>
      )}
    </div>
  );
}
