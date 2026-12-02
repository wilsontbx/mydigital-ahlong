/** Helpers for the split editor. Shares themselves are calculated in expenseMath (splitAmount). */

const toCents = (amount: number) => Math.round(amount * 100);
const fromCents = (cents: number) => cents / 100;

/** Exact amounts must add up to the total (to the cent). */
export function validateExactSplit(
  amounts: Record<string, number>,
  totalAmount: number
): { valid: boolean; difference: number } {
  const totalCents = toCents(totalAmount);
  const sumCents = Object.values(amounts).reduce((acc, val) => acc + toCents(val), 0);
  const diffCents = totalCents - sumCents;
  return { valid: diffCents === 0, difference: fromCents(diffCents) };
}

/** Percentages must add up to exactly 100 (to two decimals). */
export function validatePercentages(percentages: Record<string, number>): { valid: boolean; total: number } {
  const totalBps = Object.values(percentages).reduce((acc, val) => acc + Math.round(val * 100), 0);
  return { valid: totalBps === 10000, total: totalBps / 100 };
}

/** Percent (e.g. 33.33) → basis points (3333), as stored. */
export const toBasisPoints = (percentages: Record<string, number>) =>
  Object.fromEntries(Object.entries(percentages).map(([uid, pct]) => [uid, Math.round(pct * 100)]));

/** Percent per participant; anyone without one yet starts at an equal share. */
export function withDefaultPercentages(participants: string[], percentages: Record<string, number>) {
  const equal = participants.length > 0 ? Math.round(10000 / participants.length) / 100 : 0;
  return Object.fromEntries(participants.map((uid) => [uid, percentages[uid] ?? equal]));
}
