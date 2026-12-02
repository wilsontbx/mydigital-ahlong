/**
 * Minor units: the smallest unit of a currency (sen, satang, cents). ¥ and ₩ have none.
 * Firestore stores money as whole minor units; the app works in decimal amounts.
 *
 * The number of decimals is a fixed table (ISO 4217), not the browser's Intl data: stored amounts
 * must mean the same thing on every device and browser version, forever. Changing an entry here
 * changes the meaning of amounts already stored in that currency — don't, without a migration.
 */
const ZERO_DECIMAL = new Set([
  'BIF', 'CLP', 'DJF', 'GNF', 'ISK', 'JPY', 'KMF', 'KRW', 'PYG', 'RWF', 'UGX', 'UYI', 'VND', 'VUV', 'XAF', 'XOF', 'XPF',
]);
const THREE_DECIMAL = new Set(['BHD', 'IQD', 'JOD', 'KWD', 'LYD', 'OMR', 'TND']);

export function currencyDigits(currency: string): number {
  const code = currency.toUpperCase();
  if (ZERO_DECIMAL.has(code)) return 0;
  if (THREE_DECIMAL.has(code)) return 3;
  return 2;
}

/** Smallest amount an input should step by: '1' for ¥, '0.01' for RM, '0.001' for KD. */
export const amountStep = (currency: string) => String(10 ** -currencyDigits(currency));

export const toMinor = (amount: number, currency: string) => Math.round(amount * 10 ** currencyDigits(currency));
export const toMajor = (minor: number, currency: string) => minor / 10 ** currencyDigits(currency);
/** Round a decimal amount to what the currency can actually hold. */
export const roundMoney = (amount: number, currency: string) => toMajor(toMinor(amount, currency), currency);

/**
 * Split an integer total by weights so the parts are integers that add up exactly
 * (largest-remainder method; ties go to the earlier key).
 */
export function allocate(total: number, weights: Record<string, number>): Record<string, number> {
  const keys = Object.keys(weights).filter((k) => weights[k] > 0);
  const sum = keys.reduce((s, k) => s + weights[k], 0);
  if (keys.length === 0 || sum <= 0) return {};
  const raw = keys.map((k) => (total * weights[k]) / sum);
  const out: Record<string, number> = {};
  keys.forEach((k, i) => (out[k] = Math.floor(raw[i])));
  let left = total - keys.reduce((s, k) => s + out[k], 0);
  const byRemainder = keys
    .map((k, i) => ({ k, r: raw[i] - Math.floor(raw[i]), i }))
    .sort((a, b) => b.r - a.r || a.i - b.i);
  for (let j = 0; left > 0; j = (j + 1) % byRemainder.length, left--) out[byRemainder[j].k]++;
  return out;
}
