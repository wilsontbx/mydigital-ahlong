/** Turns Firebase auth errors ("Firebase: Error (auth/invalid-credential).") into plain language. */
const MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'That email and password don’t match. Check them and try again.',
  'auth/wrong-password': 'That email and password don’t match. Check them and try again.',
  'auth/user-not-found': 'There’s no account with that email. Want to sign up instead?',
  'auth/invalid-email': 'That doesn’t look like a valid email address.',
  'auth/email-already-in-use': 'An account with this email already exists. Try signing in.',
  'auth/weak-password': 'Use a password with at least 6 characters.',
  'auth/too-many-requests': 'Too many attempts. Wait a minute, then try again.',
  'auth/network-request-failed': 'Can’t reach the server. Check your connection and try again.',
  'auth/popup-blocked': 'Your browser blocked the Google sign-in window. Allow pop-ups and try again.',
  'auth/user-disabled': 'This account has been disabled.',
};

/** Codes that mean the user simply backed out — no error message needed. */
const SILENT = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request']);

function getAuthErrorCode(err: unknown): string | undefined {
  if (err && typeof err === 'object' && 'code' in err && typeof (err as { code: unknown }).code === 'string') {
    return (err as { code: string }).code;
  }
  return undefined;
}

export function friendlyAuthError(err: unknown, fallback = 'Something went wrong. Please try again.'): string | null {
  const code = getAuthErrorCode(err);
  if (code && SILENT.has(code)) return null;
  return (code && MESSAGES[code]) || fallback;
}
