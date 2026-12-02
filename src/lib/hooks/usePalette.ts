'use client';

import { useCallback, useSyncExternalStore } from 'react';

import { PALETTE_STORAGE_KEY, normalisePalette, type Palette } from '../utils/palette';

export type { Palette };
const EVENT = 'ahlong:palette';

function read(): Palette {
  try {
    return normalisePalette(localStorage.getItem(PALETTE_STORAGE_KEY));
  } catch {
    return 'mint';
  }
}

function applyPalette(p: Palette) {
  if (p === 'mint') document.documentElement.removeAttribute('data-palette');
  else document.documentElement.setAttribute('data-palette', p);
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener('storage', cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener('storage', cb);
  };
}

/** The colour theme for this device. Independent of light/dark mode. */
export function usePalette() {
  const palette = useSyncExternalStore(subscribe, read, () => 'mint' as Palette);

  const setPalette = useCallback((p: Palette) => {
    try {
      localStorage.setItem(PALETTE_STORAGE_KEY, p);
    } catch {
      // Storage unavailable: still apply for this visit
    }
    applyPalette(p);
    window.dispatchEvent(new Event(EVENT));
  }, []);

  return { palette, setPalette };
}
