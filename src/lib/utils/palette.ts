/** Colour themes. Shared by the server layout (boot script) and the client hook/settings UI. */
export type Palette = 'mint' | 'clean' | 'ocean' | 'warm' | 'bold' | 'berry';

export const PALETTES: Palette[] = ['mint', 'clean', 'ocean', 'warm', 'bold', 'berry'];

export const PALETTE_STORAGE_KEY = 'ahlong:palette';

/** Names used by earlier versions, so a saved choice keeps working. */
export const PALETTE_ALIASES: Record<string, Palette> = { classic: 'clean', sunset: 'warm' };

export function normalisePalette(value: string | null | undefined): Palette {
  if (!value) return 'mint';
  if ((PALETTES as string[]).includes(value)) return value as Palette;
  return PALETTE_ALIASES[value] || 'mint';
}

/**
 * Runs inline in <head> before first paint, so a saved palette is applied without a flash
 * of the default colours. Mint is the default and needs no attribute.
 */
export const PALETTE_BOOT_SCRIPT = `try{var p=localStorage.getItem('${PALETTE_STORAGE_KEY}');var a=${JSON.stringify(
  PALETTE_ALIASES
)};if(a[p])p=a[p];if(p&&p!=='mint'&&${JSON.stringify(PALETTES)}.indexOf(p)>-1)document.documentElement.setAttribute('data-palette',p)}catch(e){}`;

/** Light-mode preview colours for the picker swatches. Keep in sync with globals.css. */
export const PALETTE_INFO: Record<Palette, {
  name: string; description: string; canvas: string; surface: string; brandFrom: string; brandTo: string; accent: string; line: string;
}> = {
  mint: { name: 'Mint', description: 'Fresh greens and teal', canvas: '#eef6f2', surface: '#ffffff', brandFrom: '#047857', brandTo: '#0f766e', accent: '#10b981', line: '#dce7e2' },
  clean: { name: 'Clean', description: 'The original look: simple greys', canvas: '#f9fafb', surface: '#ffffff', brandFrom: '#1f2937', brandTo: '#374151', accent: '#10b981', line: '#e5e7eb' },
  ocean: { name: 'Ocean', description: 'Calm blues and cyan', canvas: '#edf3fb', surface: '#ffffff', brandFrom: '#1e40af', brandTo: '#0e7490', accent: '#3b82f6', line: '#d8e3f0' },
  warm: { name: 'Warm', description: 'Peach, orange and rose', canvas: '#fcede1', surface: '#fffdfb', brandFrom: '#c2410c', brandTo: '#be185d', accent: '#f97316', line: '#f0d9c6' },
  bold: { name: 'Bold', description: 'Black, white and electric lime', canvas: '#f2f2ee', surface: '#ffffff', brandFrom: '#0a0a0a', brandTo: '#1c1c1c', accent: '#a3e635', line: '#0a0a0a' },
  berry: { name: 'Berry', description: 'Playful violet and pink', canvas: '#f6f0fb', surface: '#ffffff', brandFrom: '#6d28d9', brandTo: '#be185d', accent: '#8b5cf6', line: '#e6daf1' },
};
