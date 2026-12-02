'use client';

import { useEffect, useState } from 'react';
import { onSnapshot, type DocumentReference, type FirestoreError, type Query } from 'firebase/firestore';

/*
 * The one place that subscribes to Firestore. Pass a memoised query/reference (useMemo), or null
 * to listen to nothing. Results are tied to the query they came from, so switching from one group
 * to another never shows the previous group's data as if it were loaded.
 */

interface Options {
  /** Also update when local writes are confirmed by the server (e.g. pending → saved). */
  includeMetadataChanges?: boolean;
  /**
   * For access that changes while you're using the app (a shared cash wallet): a denied listen is
   * retried for a few seconds before it's reported. The app sees a change to who can read
   * something before the server has saved it, so the first try can be refused.
   */
  retryDenied?: boolean;
}

const RETRY_DELAYS_MS = [500, 1000, 2000, 4000];

interface Live<S, T> {
  source: S;
  value: T;
  error: FirestoreError | null;
}

/** Live documents of a query: `data` is null until the first result arrives. */
export function useLiveQuery<T>(q: Query<T> | null, { includeMetadataChanges = false, retryDenied = false }: Options = {}) {
  const [state, setState] = useState<Live<Query<T>, T[]> | null>(null);

  useEffect(() => {
    if (!q) return;
    let unsubscribe = () => {};
    let timer: ReturnType<typeof setTimeout> | undefined;
    let retries = 0;
    const listen = () => {
      unsubscribe = onSnapshot(
        q,
        { includeMetadataChanges },
        (snap) => {
          retries = 0;
          setState({ source: q, value: snap.docs.map((d) => d.data()), error: null });
        },
        (error) => {
          if (retryDenied && error.code === 'permission-denied' && retries < RETRY_DELAYS_MS.length) {
            timer = setTimeout(listen, RETRY_DELAYS_MS[retries++]);
            return;
          }
          console.error('Firestore listener error:', error);
          setState({ source: q, value: [], error });
        }
      );
    };
    listen();
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [q, includeMetadataChanges, retryDenied]);

  const current = q && state?.source === q ? state : null;
  return { data: current ? current.value : null, loading: !!q && !current, error: current?.error ?? null };
}

/** A live document: `data` is null while loading or when it doesn't exist. */
export function useLiveDoc<T>(ref: DocumentReference<T> | null, { includeMetadataChanges = false }: Options = {}) {
  const [state, setState] = useState<Live<DocumentReference<T>, T | null> | null>(null);

  useEffect(() => {
    if (!ref) return;
    return onSnapshot(
      ref,
      { includeMetadataChanges },
      (snap) => setState({ source: ref, value: snap.exists() ? snap.data() : null, error: null }),
      (error) => {
        console.error('Firestore listener error:', error);
        setState({ source: ref, value: null, error });
      }
    );
  }, [ref, includeMetadataChanges]);

  const current = ref && state?.source === ref ? state : null;
  return { data: current ? current.value : null, loading: !!ref && !current, error: current?.error ?? null };
}
