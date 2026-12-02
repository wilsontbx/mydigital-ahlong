'use client';

import { useCallback, useMemo, useSyncExternalStore } from 'react';
import type { ReportConfig } from '../utils/reportEngine';

export interface SavedReport {
  id: string;
  name: string;
  config: ReportConfig;
}

const EVENT = 'ahlong:saved-reports';
const keyFor = (groupId: string) => `ahlong:reports:${groupId}`;

function read(key: string): string {
  try {
    return localStorage.getItem(key) || '[]';
  } catch {
    return '[]';
  }
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener('storage', cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener('storage', cb);
  };
}

/**
 * Reports a person saved for a group. Kept in this browser only (localStorage) — they are
 * personal views, not shared group data. Fails soft when storage is unavailable.
 */
export function useSavedReports(groupId: string) {
  const key = keyFor(groupId);
  const raw = useSyncExternalStore(subscribe, () => read(key), () => '[]');

  const reports = useMemo<SavedReport[]>(() => {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [raw]);

  const write = useCallback(
    (next: SavedReport[]) => {
      try {
        localStorage.setItem(key, JSON.stringify(next));
        window.dispatchEvent(new Event(EVENT));
        return true;
      } catch {
        return false;
      }
    },
    [key]
  );

  const save = useCallback(
    (name: string, config: ReportConfig) =>
      write([...reports, { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name, config }]),
    [reports, write]
  );

  const remove = useCallback((id: string) => write(reports.filter((r) => r.id !== id)), [reports, write]);

  return { reports, save, remove };
}
