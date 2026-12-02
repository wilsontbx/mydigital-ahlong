'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/contexts/AuthContext';
import ThemeToggle from '@/components/layout/ThemeToggle';
import Logo from '@/components/layout/Logo';
import Spinner from '@/components/ui/Spinner';
import { getNextPath } from '@/lib/utils/redirect';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) {
      router.replace(getNextPath());
    }
  }, [user, loading, router]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (user) return null;

  return (
    <div className="min-h-screen flex flex-col">
      <div className="flex items-center justify-between page-x h-16 mt-[env(safe-area-inset-top)]">
        <Logo />
        <ThemeToggle />
      </div>
      {/* Near the top on phones (the keyboard takes the bottom half); centred on bigger screens */}
      <main className="flex-1 flex items-start sm:items-center justify-center page-x pt-6 sm:pt-4 pb-[calc(4rem+env(safe-area-inset-bottom))]">
        {children}
      </main>
    </div>
  );
}
