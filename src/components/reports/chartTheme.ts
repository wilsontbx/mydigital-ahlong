import type { CSSProperties } from 'react';

/**
 * Shared Recharts styling. Axis text uses `currentColor`, so wrap each chart in an element
 * with `text-fg-muted` and it follows the theme. Tooltips read the CSS theme variables.
 */
export const axisTick = { fill: 'currentColor' } as const;

export const gridProps = { stroke: 'currentColor', strokeOpacity: 0.15, strokeDasharray: '3 3' } as const;

export const tooltipStyle: CSSProperties = {
  backgroundColor: 'var(--surface)',
  color: 'var(--fg)',
  border: '1px solid var(--line)',
  borderRadius: '12px',
  fontSize: '12px',
  boxShadow: 'var(--tooltip-shadow)',
  padding: '8px 12px',
};

export const tooltipLabelStyle: CSSProperties = { color: 'var(--fg)', fontWeight: 600, marginBottom: 2 };
export const tooltipItemStyle: CSSProperties = { color: 'var(--fg-2)', padding: 0 };
export const tooltipCursor = { fill: 'currentColor', opacity: 0.06 };


/**
 * Short axis numbers — "800", "1.2k" — so tick labels fit a phone-width axis without being
 * cut off. Every amount on a chart is in the trip currency, which the tooltip spells out.
 */
export function compactNumber(v: number): string {
  const n = Math.abs(v);
  if (n >= 1_000_000) return `${+(v / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${+(v / 1_000).toFixed(1)}k`;
  return String(Math.round(v));
}
