import { simplifyDebts } from './debtSimplifier';
import { computeBalances, totalSpent } from './expenseMath';
import type { Expense, Group } from '../types';

/** Your net position from pairwise balances: positive = others owe you, negative = you owe. */
export function myNet(balances: ReturnType<typeof computeBalances>, uid?: string): number {
  if (!uid) return 0;
  return simplifyDebts(balances).reduce((net, d) => {
    if (d.to === uid) return net + d.amount;
    if (d.from === uid) return net - d.amount;
    return net;
  }, 0);
}

/** A group's balances, your net position and total spent — all worked out from its expenses. */
export function groupSummary(expenses: Expense[], uid?: string) {
  const balances = computeBalances(expenses);
  return { balances, net: myNet(balances, uid), total: totalSpent(expenses) };
}

/** Totals owed to / by you across groups, per currency (groups can use different currencies). */
export function totalsByCurrency(groups: Group[], expensesByGroup: Record<string, Expense[]>, uid?: string) {
  const out: Record<string, { owed: number; owe: number }> = {};
  for (const g of groups) {
    const expenses = g.id ? expensesByGroup[g.id] : undefined;
    if (!expenses) continue;
    const { net } = groupSummary(expenses, uid);
    if (Math.abs(net) < 0.01) continue;
    const t = (out[g.currency] ||= { owed: 0, owe: 0 });
    if (net > 0) t.owed += net;
    else t.owe += -net;
  }
  return out;
}
