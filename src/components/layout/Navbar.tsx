'use client';

import Link from 'next/link';
import { useAuth } from '@/lib/contexts/AuthContext';
import Logo from './Logo';

/**
 * Logo home, and you (profile & settings). Light/dark and sign out live in Profile: they're
 * changed rarely, so they don't need a spot on every screen.
 */
export default function Navbar() {
  const { user } = useAuth();

  const name = user?.displayName || user?.email || '';
  const initial = name.trim().charAt(0).toUpperCase() || '?';

  return (
    <nav className="sticky top-0 z-40 pt-[env(safe-area-inset-top)] bg-surface/85 backdrop-blur-md border-b border-line">
      <div className="max-w-6xl mx-auto page-x">
        <div className="flex items-center justify-between h-14">
          <Link href="/dashboard" className="shrink-0 rounded-lg focus-ring" aria-label="Ah Long — your groups">
            <Logo />
          </Link>

          {user && (
            <Link
              href="/profile"
              className="flex items-center gap-2 rounded-full py-1 pl-1 pr-1 sm:pr-3 hover:bg-surface-muted transition-colors focus-ring"
              title="Profile & settings"
            >
              <span className="h-8 w-8 rounded-full bg-accent-soft text-accent text-sm font-bold flex items-center justify-center" aria-hidden>
                {initial}
              </span>
              <span className="text-sm font-medium text-fg-2 hidden sm:block max-w-[140px] truncate">{name}</span>
              <span className="sr-only sm:hidden">Profile & settings</span>
            </Link>
          )}
        </div>
      </div>
    </nav>
  );
}
