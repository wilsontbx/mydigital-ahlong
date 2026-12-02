import { roundMoney } from './money';
import type { CashEntry, Expense, Group, PaymentMethod } from '../types';

/*
 * Wallets: everyone has one per group, at members/{uid}/cashEntries. Its owner can share it
 * (group.cashShares: member → owner); people sharing use that one wallet together — one cash
 * balance and one average rate — and have no wallet of their own until they leave it.
 */

/** Whose wallet `uid` uses: the one shared with them, or their own. */
export function walletOwner(group: Pick<Group, 'cashShares'>, uid: string): string {
  return group.cashShares?.[uid] ?? uid;
}

/** Everyone using `owner`'s wallet: the owner first, then the people it's shared with. */
export function walletUsers(group: Pick<Group, 'cashShares'>, owner: string): string[] {
  return [owner, ...Object.entries(group.cashShares ?? {}).filter(([, o]) => o === owner).map(([uid]) => uid)];
}

/**
 * Members `uid` can share their wallet with: active, and not already in a shared wallet (neither
 * using someone's nor sharing their own).
 */
export function shareCandidates(group: Pick<Group, 'cashShares' | 'memberIds'>, uid: string): string[] {
  const shares = group.cashShares ?? {};
  const owners = new Set(Object.values(shares));
  const owner = walletOwner(group, uid);
  return group.memberIds.filter((m) => m !== owner && !(m in shares) && !owners.has(m));
}

/** Whose wallet a cash expense came out of. */
export const expenseWallet = (e: Pick<Expense, 'paidBy' | 'cashWallet'>) => e.cashWallet ?? e.paidBy;

/**
 * The wallet to save on a cash expense (undefined for other payments): the payer's current one —
 * except an edit that keeps the payer and cash keeps the wallet it was saved with, so leaving a
 * shared wallet doesn't move old expenses.
 */
export function cashWalletFor(
  group: Pick<Group, 'cashShares'>,
  paidBy: string,
  paymentMethod: PaymentMethod,
  existing?: Pick<Expense, 'paidBy' | 'paymentMethod' | 'cashWallet'> | null,
): string | undefined {
  if (paymentMethod !== 'cash') return undefined;
  if (existing && existing.paymentMethod === 'cash' && existing.paidBy === paidBy) return expenseWallet(existing);
  return walletOwner(group, paidBy);
}

const isFromWallet = (e: Expense, walletId: string) => e.paymentMethod === 'cash' && expenseWallet(e) === walletId;

/** Cash held in one currency. */
export interface CashPocket {
  currency: string;
  balance: number;
  added: number;
  spent: number;
  /** Net of count adjustments (negative = untracked spending). */
  adjusted: number;
  /** Real exchange rate from top-ups that recorded a cost: group currency per 1 unit. */
  avgRate: number | null;
  /** Top-ups that recorded a cost: cash received and what it cost (group currency). */
  costedAmount: number;
  totalCost: number;
  /** Rate used to show this pocket's value in the group currency (see cashRate); null until known. */
  valueRate: number | null;
}

export type CashEvent =
  | { kind: 'topup' | 'adjust'; key: string; date: string; currency: string; amount: number; entry: CashEntry }
  | { kind: 'expense'; key: string; date: string; currency: string; amount: number; expense: Expense };

export interface CashWallet {
  pockets: CashPocket[];
  events: CashEvent[];
  /** Everything converted to the group currency; null when a currency has no known rate. */
  totalInGroupCurrency: number | null;
}

const round = (n: number, currency: string) => roundMoney(n, currency);

/**
 * Builds a wallet (walletId = its owner): its top-ups and adjustments, minus the cash expenses
 * that came out of it (each in its own currency).
 */
export function buildCashWallet(entries: CashEntry[], expenses: Expense[], walletId: string, group: Group): CashWallet {
  const pockets = new Map<string, Omit<CashPocket, 'valueRate' | 'avgRate'> & { avgRate: number | null }>();
  const pocket = (currency: string) => {
    if (!pockets.has(currency)) {
      pockets.set(currency, { currency, balance: 0, added: 0, spent: 0, adjusted: 0, avgRate: null, costedAmount: 0, totalCost: 0 });
    }
    return pockets.get(currency)!;
  };

  const events: CashEvent[] = [];

  for (const entry of entries) {
    const p = pocket(entry.currency);
    p.balance += entry.amount;
    if (entry.type === 'topup') {
      p.added += entry.amount;
      // Only a cost in the group currency gives a rate for it
      if (entry.cost && entry.cost.amount > 0 && entry.cost.currency === group.currency) {
        p.costedAmount += entry.amount;
        p.totalCost += entry.cost.amount;
      }
    } else {
      p.adjusted += entry.amount;
    }
    events.push({ kind: entry.type, key: `c-${entry.id}`, date: entry.date, currency: entry.currency, amount: entry.amount, entry });
  }

  for (const expense of expenses) {
    if (!isFromWallet(expense, walletId)) continue;
    const currency = expense.currency;
    const p = pocket(currency);
    p.balance -= expense.amount;
    p.spent += expense.amount;
    events.push({
      kind: 'expense', key: `e-${expense.id}`, date: expense.dates[0] || '',
      currency, amount: -expense.amount, expense,
    });
  }

  // Newest first; same day: most recently created first; undated (pre-paid) last
  const created = (e: CashEvent) => {
    const ts = e.kind === 'expense' ? e.expense.createdAt : e.entry.createdAt;
    return ts?.toMillis?.() ?? Number.MAX_SAFE_INTEGER; // pending writes have no timestamp yet
  };
  events.sort((a, b) => {
    if (a.date !== b.date) {
      if (!a.date) return 1;
      if (!b.date) return -1;
      return b.date.localeCompare(a.date);
    }
    return created(b) - created(a);
  });

  const list: CashPocket[] = [...pockets.values()].map((p) => {
    const avgRate = p.costedAmount > 0 ? p.totalCost / p.costedAmount : null;
    return {
      ...p,
      balance: round(p.balance, p.currency),
      added: round(p.added, p.currency),
      spent: round(p.spent, p.currency),
      adjusted: round(p.adjusted, p.currency),
      avgRate,
      valueRate: cashRate(p.currency, group, [{ currency: p.currency, avgRate }]),
    };
  });

  // Group currency first, then by how much is held
  list.sort((a, b) => Number(b.currency === group.currency) - Number(a.currency === group.currency) || b.balance - a.balance);

  let total: number | null = 0;
  for (const p of list) {
    total = p.valueRate === null || total === null ? null : total + p.balance * p.valueRate;
  }

  return { pockets: list, events, totalInGroupCurrency: total === null ? null : round(total, group.currency) };
}

/**
 * The rate for cash spent in `currency`, in group currency per 1 unit: the payer's own
 * average cash rate — total cost ÷ total cash received, over their top-ups that recorded a cost.
 *
 * Only cash needs a rate (cards are charged in the group currency), and only the payer's real
 * cost counts: no group defaults or guesses. No rate yet → null, and the expense is saved in its
 * own currency as "rate pending" until the payer adds what their cash cost.
 * Other people's wallets are private, so pass [] when recording cash from a wallet you don't use.
 */
export function cashRate(currency: string, group: Group, payerPockets: Pick<CashPocket, 'currency' | 'avgRate'>[]): number | null {
  if (currency === group.currency) return 1;
  return payerPockets.find((p) => p.currency === currency)?.avgRate ?? null;
}

/** Readable rate: 0.13, 0.0312, 4.42 — four significant digits, no trailing zeros. */
export const formatRate = (rate: number) => String(Number(rate.toPrecision(4)));

/**
 * A wallet's cash expenses in `currency` (foreign) — the ones that follow its average cash rate,
 * whoever in the wallet paid them.
 */
export function myCashExpenses(expenses: Expense[], walletId: string, currency: string, group: Group) {
  return expenses.filter((e) => isFromWallet(e, walletId) && e.currency === currency && currency !== group.currency);
}

/**
 * A wallet's foreign cash expenses that aren't at its current average rate, by currency: pending
 * ones (no rate yet) and any priced at an older rate — e.g. ones someone outside the wallet
 * recorded, since they can't see its rate. `rate` is the wallet's current average, or null if it
 * has no top-up with a cost.
 */
export function cashNeedingRate(expenses: Expense[], pockets: CashPocket[], walletId: string, group: Group) {
  const out = new Map<string, { list: Expense[]; rate: number | null }>();
  const currencies = new Set(expenses.filter((e) => isFromWallet(e, walletId)).map((e) => e.currency));
  for (const currency of currencies) {
    const rate = pockets.find((p) => p.currency === currency)?.avgRate ?? null;
    const list = myCashExpenses(expenses, walletId, currency, group)
      .filter((e) => (rate === null ? !e.base : !e.base || Math.abs(e.base.rate - rate) > 1e-12));
    if (list.length > 0) out.set(currency, { list, rate });
  }
  return out;
}

export type RateSource = 'same-currency' | 'your-average' | 'saved' | 'pending';

/**
 * Which rate an expense uses — the money rule behind the expense form:
 *  - in the group currency: 1
 *  - cash from your wallet (yours, or the one you share) in another currency: its average cash
 *    rate, or pending until it has one (it re-prices whenever the average changes)
 *  - anything else in another currency (cash from a wallet you don't use, an old card expense):
 *    the rate it was saved with, if it's being edited without changing currency; otherwise
 *    pending, since other people's cash rates are private
 */
export function resolveExpenseRate(input: {
  currency: string;
  groupCurrency: string;
  paymentMethod: Expense['paymentMethod'];
  /** The cash comes out of the wallet you use (you paid, or someone sharing it with you did). */
  fromMyWallet: boolean;
  /** Your wallet — only used when the cash comes out of it. */
  myPockets: Pick<CashPocket, 'currency' | 'avgRate'>[];
  /** The expense being edited, if any. */
  existing?: Pick<Expense, 'currency' | 'base'> | null;
}): { rate: number | null; source: RateSource } {
  const { currency, groupCurrency, paymentMethod, fromMyWallet, myPockets, existing } = input;
  if (currency === groupCurrency) return { rate: 1, source: 'same-currency' };
  if (paymentMethod === 'cash' && fromMyWallet) {
    const avg = myPockets.find((p) => p.currency === currency)?.avgRate ?? null;
    return avg ? { rate: avg, source: 'your-average' } : { rate: null, source: 'pending' };
  }
  if (existing && existing.currency === currency && existing.base) return { rate: existing.base.rate, source: 'saved' };
  return { rate: null, source: 'pending' };
}

/**
 * Your average cash rate for a currency after adding (+1) or removing (-1) a top-up that
 * recorded a cost — null when no costed top-ups are left.
 */
export function averageAfter(
  pocket: Pick<CashPocket, 'costedAmount' | 'totalCost'> | undefined,
  amount: number,
  cost: number,
  sign: 1 | -1,
): number | null {
  const costed = (pocket?.costedAmount ?? 0) + sign * amount;
  return costed > 0.005 ? ((pocket?.totalCost ?? 0) + sign * cost) / costed : null;
}
