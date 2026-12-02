import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { formatCurrency } from '@/lib/utils/currency';

/** After saving your own cash with no rate yet: offer to add the exchange that converts it. */
export default function PendingCashPrompt({ saved, onLater, onGoToCash }: {
  saved: { amount: number; currency: string } | null;
  onLater: () => void;
  onGoToCash: () => void;
}) {
  return (
    <ConfirmDialog
      isOpen={saved !== null}
      onClose={onLater}
      onConfirm={onGoToCash}
      title={`Add your ${saved?.currency} exchange?`}
      confirmLabel="Go to Cash"
      cancelLabel="Later"
      tone="primary"
    >
      {saved && (
        <p>
          <span className="font-semibold text-fg">{formatCurrency(saved.amount, saved.currency)}</span> is saved,
          but it isn’t in totals or balances yet. Add what your {saved.currency} cash cost and it’ll be converted at your
          average rate.
        </p>
      )}
    </ConfirmDialog>
  );
}
