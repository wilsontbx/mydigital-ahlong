import { currencyDigits } from './money';

/** RM9.30, S$9.30, ¥920, KD1.250 — each currency shown with its own number of decimals. */
export function formatCurrency(amount: number, currency: string = 'MYR'): string {
  const digits = currencyDigits(currency);
  try {
    return new Intl.NumberFormat('en-MY', {
      style: 'currency',
      currency,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(digits)}`;
  }
}
