import ScrollRow from '@/components/ui/ScrollRow';
import { formatCurrency } from '@/lib/utils/currency';
import type { groupExpensesByDay } from '@/lib/utils/expenseList';

type Summary = ReturnType<typeof groupExpensesByDay>['summary'];

/**
 * Totals for the expenses shown — used while filtering (the trip's own totals are in the header) —
 * plus how many wait for a cash rate. `pendingOnly` shows just that warning.
 */
export default function SummaryBar({ summary, currency, signedIn, pendingOnly = false }: {
  summary: Summary;
  currency: string;
  signedIn: boolean;
  pendingOnly?: boolean;
}) {
  return (
    <div className="mb-3">
      <ScrollRow className="gap-2 text-xs">
        {summary.pending > 0 && (
          <div className="bg-owe-soft text-owe px-2.5 py-1.5 rounded-lg shrink-0 font-medium" title="Saved in their own currency until the payer adds what their cash cost">
            ⏳ {summary.pending} not in totals yet
          </div>
        )}
        {!pendingOnly && (
          <>
            <div className="bg-surface-muted px-2.5 py-1.5 rounded-lg shrink-0">
              <span className="text-fg-muted">Total </span>
              <span className="font-semibold text-fg tabular-nums">{formatCurrency(summary.totalSpent, currency)}</span>
            </div>
            {signedIn && (
              <>
                <div className="bg-surface-muted px-2.5 py-1.5 rounded-lg shrink-0">
                  <span className="text-fg-muted">Your share </span>
                  <span className="font-semibold text-fg tabular-nums">{formatCurrency(summary.myTotal, currency)}</span>
                </div>
                <div className="bg-surface-muted px-2.5 py-1.5 rounded-lg shrink-0">
                  <span className="text-fg-muted">You paid </span>
                  <span className="font-semibold text-fg tabular-nums">{formatCurrency(summary.youPaid, currency)}</span>
                </div>
              </>
            )}
          </>
        )}
      </ScrollRow>
    </div>
  );
}
