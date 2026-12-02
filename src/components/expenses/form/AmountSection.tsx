import type { ReactNode } from 'react';
import Link from 'next/link';
import Select, { type SelectOption } from '@/components/ui/Select';
import { formatCurrency } from '@/lib/utils/currency';
import { formatRate, type RateSource } from '@/lib/utils/cashWallet';
import { amountStep } from '@/lib/utils/money';
import { routes } from '@/lib/routes';

interface AmountSectionProps {
  groupId: string;
  groupCurrency: string;
  amount: string;
  onAmountChange: (value: string) => void;
  currency: string;
  currencyOptions: SelectOption[];
  onCurrencyChange: (code: string) => void;
  autoFocus: boolean;
  /** Rate state for an amount in another currency (see resolveExpenseRate). */
  isPending: boolean;
  rate: number;
  rateSource: RateSource;
  convertedAmount: number;
  /** The cash comes out of the wallet you use, so you can add its exchange. */
  fromMyWallet: boolean;
  payerName: string;
  /** Shown after switching away from cash changed the amount. */
  switchNote: string | null;
  /** Your cash left in this currency after this expense, when paying cash yourself. */
  cashLeft: number | null;
  /** The card/cash switch, shown above the number since it decides the currency. */
  paymentPicker: ReactNode;
}

/** How you paid, then the amount: currency, amount, and what it converts to — or why it can't yet. */
export default function AmountSection(p: AmountSectionProps) {
  const numAmount = parseFloat(p.amount) || 0;
  const isDifferentCurrency = p.currency !== p.groupCurrency;

  return (
    <div className="rounded-2xl bg-accent-soft px-4 py-4 text-center">
      {p.paymentPicker}
      <label htmlFor="expense-amount" className="sr-only">Amount</label>
      <div className="mt-3 flex items-center justify-center gap-2">
        {p.currencyOptions.length > 1 ? (
          <Select compact aria-label="Currency" value={p.currency} onChange={p.onCurrencyChange} options={p.currencyOptions} className="shrink-0" />
        ) : (
          <span className="shrink-0 text-lg font-semibold text-fg-muted">{p.groupCurrency}</span>
        )}
        <input
          id="expense-amount"
          type="number"
          inputMode="decimal"
          step={amountStep(p.currency)}
          min={amountStep(p.currency)}
          value={p.amount}
          onChange={(e) => p.onAmountChange(e.target.value)}
          placeholder="0.00"
          autoFocus={p.autoFocus}
          required
          className="min-w-0 w-full max-w-[13rem] bg-transparent text-4xl font-bold tracking-tight text-fg tabular-nums outline-none placeholder:text-fg-subtle [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
      </div>

      {isDifferentCurrency ? (
        p.isPending ? (
          <div className="mt-3 rounded-xl bg-surface px-3 py-2.5 text-left text-xs text-fg-2 border border-line">
            <p>
              <span className="font-semibold text-fg">No {p.currency} cash rate yet.</span>{' '}
              {p.fromMyWallet
                ? `It’s saved in ${p.currency} and left out of totals until you add what your ${p.currency} cash cost.`
                : `It’s saved in ${p.currency} and left out of totals until ${p.payerName} adds what their ${p.currency} cash cost.`}
            </p>
            {p.fromMyWallet && (
              <Link href={routes.cash(p.groupId, p.currency)} className="mt-1.5 inline-block font-semibold text-accent hover:underline">
                Add {p.currency} exchange in Cash →
              </Link>
            )}
          </div>
        ) : (
          <p className="mt-2 text-sm text-fg-2 tabular-nums">
            {numAmount > 0 && <>≈ <span className="font-semibold">{formatCurrency(p.convertedAmount, p.groupCurrency)}</span> · </>}
            {/* "1 SGD = 122.9 JPY" reads better than "1 JPY = 0.008137 SGD" */}
            <span className="text-xs text-fg-muted whitespace-nowrap">
              {p.rateSource === 'saved' ? 'saved rate' : 'your cash rate'} 1 {p.groupCurrency} = {formatRate(1 / p.rate)} {p.currency}
            </span>
          </p>
        )
      ) : p.switchNote ? (
        <p className="mt-2 text-xs text-fg-2">{p.switchNote}</p>
      ) : null}

      {p.cashLeft !== null && (
        <p className={`mt-2 text-xs font-medium tabular-nums ${p.cashLeft < 0 ? 'text-danger' : 'text-fg-2'}`}>
          {p.cashLeft < 0
            ? `That’s ${formatCurrency(-p.cashLeft, p.currency)} more than the cash you’ve tracked`
            : `Cash left after this: ${formatCurrency(p.cashLeft, p.currency)}`}
        </p>
      )}
    </div>
  );
}
