'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { auth } from '../firebase/config';

interface AuthContextType {
  user: FirebaseUser | null;
  loading: boolean;
  /** Re-render with the latest profile — after changing your name (Firebase doesn't announce that). */
  refreshUser: () => void;
}

const AuthContext = createContext<AuthContextType>({ user: null, loading: true, refreshUser: () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState(true);
  // The user object is updated in place, so bump this to pass it on as a new value
  const [version, setVersion] = useState(0);
  const refreshUser = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    // Timeout fallback — if Firebase takes more than 5s, stop loading
    const timeout = setTimeout(() => {
      setLoading(false);
    }, 5000);

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      clearTimeout(timeout);
      setUser(user);
      setLoading(false);
    }, (error) => {
      clearTimeout(timeout);
      console.error('Auth error:', error);
      setLoading(false);
    });

    return () => {
      clearTimeout(timeout);
      unsubscribe();
    };
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- `version` is the point: same user, newer profile
  const value = useMemo(() => ({ user, loading, refreshUser }), [user, loading, refreshUser, version]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
