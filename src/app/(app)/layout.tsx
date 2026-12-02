'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/contexts/AuthContext';
import Navbar from '@/components/layout/Navbar';
import Spinner from '@/components/ui/Spinner';
import { loginUrlForCurrentPage } from '@/lib/utils/redirect';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      // Keep where they were going (e.g. an invite link) so sign-in can bring them back
      router.replace(loginUrlForCurrentPage());
    }
  }, [user, loading, router]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="max-w-6xl mx-auto page-x pt-5 sm:pt-8 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:pb-8">
        {children}
      </main>
    </div>
  );
}
