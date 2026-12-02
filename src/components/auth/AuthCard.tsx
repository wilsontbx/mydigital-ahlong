import { type ReactNode } from 'react';
import GoogleSignInButton from './GoogleSignInButton';
import { flushOnPhone } from '../ui/Card';

/** Shared frame for the sign-in and sign-up screens. */
export default function AuthCard({
  title, subtitle, children, footer,
}: { title: string; subtitle: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="w-full max-w-sm mx-auto">
      <div className="text-center mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-fg">{title}</h1>
        <p className="mt-1.5 text-sm text-fg-muted">{subtitle}</p>
      </div>

      <div className={`bg-surface rounded-2xl shadow-card border border-line p-5 sm:p-6 ${flushOnPhone}`}>
        <GoogleSignInButton />

        <div className="relative my-5" aria-hidden>
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-line" />
          </div>
          {/* Canvas behind the word on phones (no card there), surface inside the card */}
          <div className="relative flex justify-center text-xs">
            <span className="px-2 bg-canvas sm:bg-surface text-fg-muted">or</span>
          </div>
        </div>

        {children}
      </div>

      <p className="mt-5 text-center text-sm text-fg-muted">{footer}</p>
    </div>
  );
}

export function FormError({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div role="alert" className="p-3 rounded-lg bg-danger-soft text-danger text-sm">
      {message}
    </div>
  );
}
