import { Timestamp } from 'firebase/firestore';

/*
 * Data model (Firestore):
 *
 *   invites/{code}                                Invite (create-only)
 *   groups/{groupId}                              Group
 *     expenses/{expenseId}                        Expense
 *     members/{uid}/cashEntries/{entryId}         CashEntry (uid's wallet: private to them and
 *                                                 anyone they share it with — see Group.cashShares)
 *
 * Money: Firestore stores whole minor units (฿850.00 → 85000, ¥500 → 500). The converters in
 * lib/firebase/converters.ts turn them into ordinary decimal amounts, which is what the app
 * works with everywhere else. Every money value carries (or sits next to) its currency.
 *
 * Balances and totals aren't stored: they're calculated from the expenses' shares.
 */

export type MemberStatus = 'active' | 'left';

export interface GroupMember {
  displayName: string;
  /** 'left' keeps the name on old expenses after someone leaves or is removed. */
  status: MemberStatus;
  joinedAt?: Timestamp;
  /** The invite code used to join — the security rules require it when adding yourself. */
  joinCode?: string;
}

export interface Group {
  id?: string;
  name: string;
  description: string;
  category: 'travel' | 'household' | 'couple' | 'other';
  currency: string;
  startDate?: string;
  endDate?: string;
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  /** Active members — used for queries and security rules. */
  memberIds: string[];
  /** Everyone who has been in the group, including people who left. */
  members: Record<string, GroupMember>;
  inviteCode: string;
  /**
   * Shared cash wallets: member uid → the uid whose wallet they use. A member listed here has no
   * wallet of their own while they share; they use that one with its owner (and anyone else in it).
   */
  cashShares: Record<string, string>;
}

export type SplitType = 'equal' | 'exact' | 'percent';

/** How an expense is split — as the person entered it. Shares are calculated from this. */
export type ExpenseSplit =
  | { type: 'equal'; participants: string[] }
  /** Amounts in the expense's own currency; they add up to the expense amount. */
  | { type: 'exact'; amounts: Record<string, number> }
  /** Basis points: 10000 = 100%. */
  | { type: 'percent'; basisPoints: Record<string, number> };

export type PaymentMethod = 'cash' | 'card' | 'ewallet' | 'transfer' | 'other';

export type ExpenseType = 'regular' | 'prepaid';

/** The expense converted to the group currency. */
export interface ExpenseBase {
  /** The group currency. */
  currency: string;
  /** Group currency per 1 unit of the expense currency (1 when they're the same). */
  rate: number;
  amount: number;
  /** Who owes what, in `currency`; adds up exactly to `amount`. */
  shares: Record<string, number>;
}

export interface Expense {
  id?: string;
  description: string;
  category: string;
  type: ExpenseType;
  paymentMethod: PaymentMethod;
  /** yyyy-MM-dd; several days spread one cost (e.g. a 3-night stay); empty for undated pre-paid. */
  dates: string[];
  paidBy: string;
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  /** What was paid, in the currency it was paid in. */
  currency: string;
  amount: number;
  split: ExpenseSplit;
  /**
   * null = rate pending: cash in another currency, before the payer recorded what their cash
   * cost. It's left out of balances and totals until it has a rate.
   */
  base: ExpenseBase | null;
  /**
   * Cash only: whose wallet the cash came from (the payer's, or the one they shared at the time).
   * Kept so history stays put when someone leaves a shared wallet. Missing = the payer's.
   */
  cashWallet?: string;
}

/**
 * A change to a wallet's physical cash, outside of expenses. Stored under
 * groups/{groupId}/members/{uid}/cashEntries — the path says whose wallet it is.
 * Cash *spending* isn't stored here: it comes from expenses they paid with paymentMethod 'cash'.
 */
export type CashEntryType = 'topup' | 'adjust';

export interface CashEntry {
  id?: string;
  type: CashEntryType;
  currency: string;
  /** Positive adds cash. Adjustments from counting can be negative. */
  amount: number;
  /** Top-ups: what the cash cost (in the group currency) — this is what sets your cash rate. */
  cost: { currency: string; amount: number } | null;
  note?: string;
  /** yyyy-MM-dd */
  date: string;
  /** Who added it — anyone using the wallet can. Missing on older entries = the wallet's owner. */
  by?: string;
  createdAt: Timestamp;
}

export interface Invite {
  groupId: string;
  createdBy: string;
  createdAt: Timestamp;
}

export interface SimplifiedDebt {
  from: string;
  to: string;
  amount: number;
}
