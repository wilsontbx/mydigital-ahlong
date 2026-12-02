'use client';

import { type ButtonHTMLAttributes, type ReactNode } from 'react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  children: ReactNode;
}

const baseStyles =
  'inline-flex items-center justify-center gap-2 font-semibold rounded-lg transition-colors focus-ring disabled:opacity-50 disabled:cursor-not-allowed select-none';

const variants = {
  primary: 'bg-accent-solid text-on-accent hover:bg-accent-solid-hover shadow-sm',
  secondary: 'bg-surface text-fg border border-line-strong hover:bg-surface-hover shadow-sm',
  danger: 'bg-red-700 text-white hover:bg-red-800 dark:bg-red-600 dark:hover:bg-red-500 shadow-sm',
  ghost: 'bg-transparent text-fg-2 hover:bg-surface-muted hover:text-fg',
};

const sizes = {
  sm: 'h-8 px-3 text-sm',
  md: 'h-10 px-4 text-sm',
  lg: 'h-12 px-6 text-base',
};

/** Shared class string so links can look like buttons without nesting <button> in <a>. */
export function buttonClasses(variant: keyof typeof variants = 'primary', size: keyof typeof sizes = 'md', className = '') {
  return `${baseStyles} ${variants[variant]} ${sizes[size]} ${className}`;
}

export default function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  children,
  className = '',
  disabled,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClasses(variant, size, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && (
        <svg className="animate-spin -ml-0.5 h-4 w-4" fill="none" viewBox="0 0 24 24" aria-hidden>
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
      )}
      {children}
    </button>
  );
}
