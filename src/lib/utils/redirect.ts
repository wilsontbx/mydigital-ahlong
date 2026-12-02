/**
 * Where to send the user after signing in. Reads `?next=` from the current URL and only
 * accepts same-site paths, so a crafted link can't redirect people to another domain.
 */
export function getNextPath(fallback = '/dashboard'): string {
  if (typeof window === 'undefined') return fallback;
  const next = new URLSearchParams(window.location.search).get('next');
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') ? next : fallback;
}

/** `/login?next=…` for the page the user is on right now. */
export function loginUrlForCurrentPage(): string {
  if (typeof window === 'undefined') return '/login';
  const here = window.location.pathname + window.location.search;
  return here === '/' || here.startsWith('/dashboard') ? '/login' : `/login?next=${encodeURIComponent(here)}`;
}
