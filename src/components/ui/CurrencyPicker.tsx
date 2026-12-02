'use client';

import { useId, useState } from 'react';
import { POPULAR_CURRENCIES } from '@/lib/utils/currencies';
import Select, { type SelectOption } from './Select';

const CUSTOM = '__custom__';
const OPTIONS: SelectOption[] = [
  ...POPULAR_CURRENCIES.map((c) => ({ value: c.code, label: c.code, hint: c.name, icon: c.flag })),
  { value: CUSTOM, label: 'Other currency…', icon: '🌐' },
];

interface CurrencyPickerProps {
  value: string;
  onChange: (code: string) => void;
  label?: string;
  hint?: string;
  /** Shown as the first option while no currency is chosen (value === ''). */
  placeholder?: string;
}

export default function CurrencyPicker({ value, onChange, label, hint, placeholder = 'Choose a currency' }: CurrencyPickerProps) {
  const id = useId();
  const [showCustom, setShowCustom] = useState(false);
  const isPopular = POPULAR_CURRENCIES.some((c) => c.code === value);
  const selectValue = showCustom || (value && !isPopular) ? CUSTOM : value;

  return (
    <div>
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-fg-2 mb-1.5">
          {label}
        </label>
      )}
      <Select
        id={id}
        value={selectValue}
        options={OPTIONS}
        placeholder={placeholder}
        onChange={(v) => {
          if (v === CUSTOM) {
            setShowCustom(true);
          } else {
            setShowCustom(false);
            onChange(v);
          }
        }}
      />
      {showCustom && (
        <input
          type="text"
          value={isPopular ? '' : value}
          onChange={(e) => onChange(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3))}
          placeholder="3-letter code, e.g. BRL"
          aria-label="Currency code"
          maxLength={3}
          className="field mt-2 text-sm uppercase tracking-wider font-mono"
          autoFocus
        />
      )}
      {hint && <p className="mt-1.5 text-xs text-fg-muted">{hint}</p>}
    </div>
  );
}
