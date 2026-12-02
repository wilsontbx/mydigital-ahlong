/**
 * Stable colours for people and categories, shared by avatars, tiles and charts so the
 * same person / category looks the same everywhere. All hues are mid-dark (≈600 shades)
 * so white initials stay legible on them in both themes.
 */

export const PERSON_COLORS = [
  '#2563eb', // blue
  '#db2777', // pink
  '#7c3aed', // violet
  '#d97706', // amber
  '#0891b2', // cyan
  '#dc2626', // red
  '#4f46e5', // indigo
  '#ea580c', // orange
  '#0d9488', // teal
  '#9333ea', // purple
];

function hash(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/**
 * Colour for a person. Pass the group's memberIds so members get distinct colours
 * (by join order); falls back to a hash for anyone not in the list.
 */
export function personColor(uid: string, memberIds?: string[]): string {
  const i = memberIds ? memberIds.indexOf(uid) : -1;
  return PERSON_COLORS[(i >= 0 ? i : hash(uid)) % PERSON_COLORS.length];
}

export interface CategoryStyle {
  icon: string;
  color: string;
}

const CATEGORY_STYLES: Record<string, CategoryStyle> = {
  'Food & Drinks': { icon: '🍜', color: '#ea580c' },
  Transport: { icon: '🚕', color: '#2563eb' },
  Accommodation: { icon: '🏨', color: '#7c3aed' },
  'Activities & Tours': { icon: '🎟️', color: '#db2777' },
  Shopping: { icon: '🛍️', color: '#c026d3' },
  Groceries: { icon: '🛒', color: '#16a34a' },
  Utilities: { icon: '💡', color: '#ca8a04' },
  Entertainment: { icon: '🎬', color: '#4f46e5' },
  Others: { icon: '📦', color: '#64748b' },
};

const CUSTOM_COLORS = ['#0891b2', '#0d9488', '#9333ea', '#be123c', '#65a30d', '#0369a1'];

export function categoryStyle(category: string): CategoryStyle {
  return CATEGORY_STYLES[category] || { icon: '🏷️', color: CUSTOM_COLORS[hash(category || '?') % CUSTOM_COLORS.length] };
}

export const PAYMENT_STYLES: Record<string, { label: string; icon: string; color: string }> = {
  card: { label: 'Card', icon: '💳', color: '#2563eb' },
  cash: { label: 'Cash', icon: '💵', color: '#16a34a' },
  ewallet: { label: 'E-wallet', icon: '📱', color: '#d97706' },
  transfer: { label: 'Bank transfer', icon: '🏦', color: '#7c3aed' },
  other: { label: 'Other', icon: '📝', color: '#64748b' },
};

/** Soft tinted background for a colour — works on light and dark surfaces. */
export function tint(color: string, pct = 16): string {
  return `color-mix(in srgb, ${color} ${pct}%, transparent)`;
}
