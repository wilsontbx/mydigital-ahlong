'use client';

import { ThemeProvider } from 'next-themes';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from '@/lib/contexts/AuthContext';

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <AuthProvider>
        {children}
        <Toaster
          position="bottom-center"
          containerStyle={{ bottom: 'calc(16px + env(safe-area-inset-bottom))' }}
          toastOptions={{
            style: {
              background: 'var(--surface)',
              color: 'var(--fg)',
              border: '1px solid var(--line)',
              boxShadow: 'var(--tooltip-shadow)',
              fontSize: '14px',
              borderRadius: '12px',
            },
            success: { iconTheme: { primary: 'var(--accent-line)', secondary: 'var(--surface)' } },
          }}
        />
      </AuthProvider>
    </ThemeProvider>
  );
}
