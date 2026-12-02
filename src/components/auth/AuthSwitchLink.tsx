'use client';

import Link from 'next/link';
import { useLocationSearch } from '@/lib/hooks/useMounted';

/** Link between /login and /register that keeps the `?next=` return path (e.g. from an invite link). */
export default function AuthSwitchLink({ href, children }: { href: '/login' | '/register'; children: React.ReactNode }) {
  const search = useLocationSearch();

  return (
    <Link href={`${href}${search}`} className="text-accent hover:underline font-semibold">
      {children}
    </Link>
  );
}
