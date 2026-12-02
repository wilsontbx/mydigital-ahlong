'use client';

import Link from 'next/link';
import { formatCurrency } from '@/lib/utils/currency';
import Avatar from '@/components/ui/Avatar';
import CategoryIcon from '@/components/ui/CategoryIcon';
import DeleteExpenseButton from './DeleteExpenseButton';
import { formatDateShort } from '@/lib/utils/dateFormat';
import type { Expense, GroupMember } from '@/lib/types';
import { participantsOf, sharesInOwnCurrency } from '@/lib/utils/expenseMath';
import { PAYMENT_STYLES } from '@/lib/utils/colors';
import { routes } from '@/lib/routes';

interface ExpenseItemProps {
  expense: Expense;
  members: Record<string, GroupMember>;
  memberIds?: string[];
  currency: string;
  groupId: string;
  currentUserId?: string;
  /** Show the date in the row — off under a day header, which already says it. */
  showDate?: boolean;
  /** Open/closed is held by the list, so only one row is open at a time. */
  expanded: boolean;
  onToggle: () => void;
}

/**
 * One expense, in two lines: what and who paid on the left, amount and your part on the right.
 * Tap to open the conversion, an uneven split, and edit/delete.
 */
export default function ExpenseItem({ expense, members, memberIds, currency, groupId, currentUserId, showDate = false, expanded, onToggle }: ExpenseItemProps) {
  const paidByName = members[expense.paidBy]?.displayName || 'Unknown';
  const isYouPaid = expense.paidBy === currentUserId;
  const isDifferentCurrency = expense.currency && expense.currency !== currency;
  // Rate pending: there's no group-currency amount yet, so show it and its shares in its own currency
  const pending = expense.base === null;
  const shareCurrency = pending ? expense.currency : currency;
  const shares = expense.base ? expense.base.shares : sharesInOwnCurrency(expense);
  const myShare = currentUserId ? shares[currentUserId] || 0 : 0;
  const totalAmount = expense.base ? expense.base.amount : expense.amount;
  const participants = participantsOf(expense.split);
  const activeMembers = Object.values(members).filter((m) => m.status !== 'left').length;
  // "Everyone, equally" is the usual case — only call out a split that's different
  const isUsualSplit = expense.split.type === 'equal' && participants.length >= activeMembers;
  const payment = expense.paymentMethod ? PAYMENT_STYLES[expense.paymentMethod] : undefined;

  const dates = expense.dates;
  // Under a day header the date is already shown — unless the cost is spread over several days
  const dateLabel = dates.length > 0 && (showDate || dates.length > 1) ? formatDateShort(dates) : '';
  const meta = [
    `${isYouPaid ? 'You' : paidByName} paid`,
    !isUsualSplit && (participants.length === 1 ? `for ${participants[0] === currentUserId ? 'you' : members[participants[0]]?.displayName || '1 person'}` : `${participants.length} people`),
    dateLabel,
  ].filter(Boolean).join(' · ');

  const detailId = `expense-${expense.id}-detail`;
  const lent = totalAmount - myShare;
  // Payer sees what they lent (even if they're not in the split, e.g. A pays 100 for B only);
  // others see what they owe for it.
  const yourPart = !currentUserId
    ? null
    : isYouPaid
      ? lent > 0.005 ? { text: `you lent ${formatCurrency(lent, shareCurrency)}`, cls: 'text-positive' } : null
      : myShare > 0 ? { text: `you owe ${formatCurrency(myShare, shareCurrency)}`, cls: 'text-owe' } : { text: 'not involved', cls: 'text-fg-subtle' };

  return (
    <div>
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={detailId}
        className="bleed text-left py-3 px-2 flex items-center gap-3 rounded-xl hover:bg-surface-hover active:bg-surface-muted transition-colors focus-ring"
        onClick={onToggle}
      >
        <CategoryIcon category={expense.category} />

        <span className="flex-1 min-w-0">
          <span className="flex items-center gap-1.5 min-w-0">
            <span className="text-sm font-semibold text-fg truncate">{expense.description}</span>
            {pending && (
              <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded-md font-semibold bg-owe-soft text-owe" title="Not in totals until the payer adds what their cash cost">
                Rate pending
              </span>
            )}
          </span>
          <span className="mt-0.5 flex items-center gap-1.5 text-xs text-fg-muted min-w-0">
            <Avatar uid={expense.paidBy} name={paidByName} memberIds={memberIds} size="xs" />
            <span className="truncate">{meta}</span>
            {payment && (
              <span className="shrink-0 text-[11px]" title={`Paid with ${payment.label.toLowerCase()}`} aria-label={`Paid with ${payment.label.toLowerCase()}`}>
                {payment.icon}
              </span>
            )}
          </span>
        </span>

        <span className="text-right shrink-0">
          <span className="block text-sm font-bold text-fg tabular-nums">
            {formatCurrency(expense.amount, isDifferentCurrency ? expense.currency : currency)}
          </span>
          {/* Room on wider screens for what a foreign amount came to; on phones it's in the detail */}
          {isDifferentCurrency && !pending && (
            <span className="hidden sm:block text-[11px] text-fg-muted tabular-nums">≈ {formatCurrency(totalAmount, currency)}</span>
          )}
          {yourPart && <span className={`block mt-0.5 text-xs font-medium tabular-nums ${yourPart.cls}`}>{yourPart.text}</span>}
        </span>
      </button>

      {expanded && (
        <div id={detailId} className="pb-3 pl-[3.25rem] space-y-2">
          {(isDifferentCurrency && !pending) || payment ? (
            <p className="text-xs text-fg-muted tabular-nums">
              {/* Wider screens already show the conversion in the row */}
              {isDifferentCurrency && !pending && (
                <span className="sm:hidden">
                  ≈ <span className="font-semibold text-fg-2">{formatCurrency(totalAmount, currency)}</span>
                  {payment && ' · '}
                </span>
              )}
              {payment && `Paid with ${payment.label.toLowerCase()}`}
            </p>
          ) : null}

          {/* Everyone equally needs no breakdown; an uneven or partial split does */}
          {!isUsualSplit && (
          <ul className="rounded-xl bg-surface-muted px-3 py-2 space-y-1.5">
            {Object.entries(shares).map(([uid, share]) => (
              <li key={uid} className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-2 min-w-0">
                  <Avatar uid={uid} name={members[uid]?.displayName || '?'} memberIds={memberIds} size="xs" />
                  <span className="text-fg-2 truncate">
                    {uid === currentUserId ? 'You' : members[uid]?.displayName || 'Former member'}
                  </span>
                </span>
                <span className="text-fg font-medium tabular-nums">{formatCurrency(share, shareCurrency)}</span>
              </li>
            ))}
          </ul>
          )}

          {expense.id && (
            <div className="flex gap-2">
              <Link
                href={routes.editExpense(groupId, expense.id)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold h-9 px-3.5 rounded-lg text-accent bg-accent-soft hover:opacity-90 transition-opacity focus-ring"
              >
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536M9 13l6.586-6.586a2 2 0 112.828 2.828L11.828 15.828a2 2 0 01-1.414.586H8v-2.414a2 2 0 01.586-1.414z" />
                </svg>
                Edit
              </Link>
              <DeleteExpenseButton expense={expense} groupId={groupId} currency={currency} className="h-9 !px-3.5" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
