import { formatCurrency } from '@/lib/utils/currency';
import type { GroupMember, SimplifiedDebt } from '@/lib/types';

interface BalanceSummaryProps {
  /** Who pays whom, already simplified (see simplifyDebts). */
  debts: SimplifiedDebt[];
  members: Record<string, GroupMember>;
  currency: string;
  currentUserId?: string;
}

/**
 * Who pays whom to settle up. Colour is from *your* point of view:
 * green = money coming to you, orange = you need to pay, neutral = between other people.
 */
export default function BalanceSummary({ debts, members, currency, currentUserId }: BalanceSummaryProps) {
  const name = (uid: string) => members[uid]?.displayName || 'Former member';

  // Your own debts first, then the rest
  const mine = (d: { from: string; to: string }) => d.from === currentUserId || d.to === currentUserId;
  const sorted = [...debts].sort((a, b) => Number(mine(b)) - Number(mine(a)));

  return (
    <ul className="space-y-1.5">
      {sorted.map((debt) => {
        const youPay = debt.from === currentUserId;
        const youGet = debt.to === currentUserId;
        const tone = youPay
          ? 'bg-owe-soft text-owe'
          : youGet
            ? 'bg-positive-soft text-positive'
            : 'bg-surface-muted text-fg-2';

        return (
          <li
            key={`${debt.from}-${debt.to}`}
            className={`flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm ${tone}`}
          >
            <span className="min-w-0 truncate">
              {youPay ? (
                <>You pay <span className="font-semibold">{name(debt.to)}</span></>
              ) : youGet ? (
                <><span className="font-semibold">{name(debt.from)}</span> pays you</>
              ) : (
                <>
                  <span className="font-semibold">{name(debt.from)}</span>
                  <span className="opacity-70"> pays </span>
                  <span className="font-semibold">{name(debt.to)}</span>
                </>
              )}
            </span>
            <span className="font-bold tabular-nums shrink-0">{formatCurrency(debt.amount, currency)}</span>
          </li>
        );
      })}
    </ul>
  );
}
