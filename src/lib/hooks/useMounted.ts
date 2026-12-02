import { useSyncExternalStore } from 'react';

const noopSubscribe = () => () => {};

/** False during SSR and hydration, true afterwards — for UI that depends on client-only state (theme, URL). */
export function useMounted(): boolean {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

/** The current `location.search` on the client, '' on the server. */
export function useLocationSearch(): string {
  return useSyncExternalStore(noopSubscribe, () => window.location.search, () => '');
}
