'use client';

import { useState, type ComponentProps } from 'react';
import Input from '../ui/Input';

/** A password field with Show/Hide — easy to mistype on a phone keyboard and not see it. */
export default function PasswordInput(props: Omit<ComponentProps<typeof Input>, 'type' | 'end'>) {
  const [shown, setShown] = useState(false);
  return (
    <Input
      {...props}
      type={shown ? 'text' : 'password'}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      end={
        <button
          type="button"
          onClick={() => setShown((v) => !v)}
          aria-pressed={shown}
          aria-label={shown ? 'Hide password' : 'Show password'}
          className="h-9 px-2.5 rounded-lg text-xs font-semibold text-fg-muted hover:text-fg hover:bg-surface-hover focus-ring"
        >
          {shown ? 'Hide' : 'Show'}
        </button>
      }
    />
  );
}
