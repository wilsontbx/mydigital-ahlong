/**
 * Copy text, also where the async Clipboard API is missing or blocked — plain http on a LAN
 * address (testing on a phone), embedded previews/iframes, older browsers.
 * Resolves true when the text was copied.
 */
export async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Blocked (permissions policy, insecure context) — try the legacy way below
    }
  }
  return legacyCopy(text);
}

/** document.execCommand('copy') on an off-screen textarea: deprecated, but works without a secure context. */
function legacyCopy(text: string): boolean {
  const el = document.createElement('textarea');
  el.value = text;
  el.setAttribute('readonly', '');
  el.style.position = 'fixed';
  el.style.top = '0';
  el.style.left = '-9999px';
  el.style.opacity = '0';
  document.body.appendChild(el);
  // iOS needs a real selection range, not just select()
  el.select();
  el.setSelectionRange(0, text.length);
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  document.body.removeChild(el);
  return ok;
}
