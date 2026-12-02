'use client';

import { splitAmount } from '@/lib/utils/expenseMath';
import { toBasisPoints, validateExactSplit, validatePercentages, withDefaultPercentages } from '@/lib/utils/splitCalculator';
import { formatCurrency } from '@/lib/utils/currency';
import type { GroupMember, SplitType } from '@/lib/types';
import { amountStep } from '@/lib/utils/money';

interface SplitSelectorProps {
  splitType: SplitType;
  onSplitTypeChange: (type: SplitType) => void;
  /** The expense amount, in the expense's own currency — splits are always entered in it. */
  amount: number;
  currency: string;
  participants: string[];
  members: Record<string, GroupMember>;
  currentUserId?: string;
  /** Exact amounts per person (expense currency). */
  amounts: Record<string, number>;
  onAmountsChange: (amounts: Record<string, number>) => void;
  /** Percent per person (e.g. 33.33). */
  percentages: Record<string, number>;
  onPercentagesChange: (percentages: Record<string, number>) => void;
}

const SPLIT_TYPES: { value: SplitType; label: string }[] = [
  { value: 'equal', label: 'Equally' },
  { value: 'exact', label: 'Amounts' },
  { value: 'percent', label: 'By %' },
];

/**
 * Edits the split definition (who pays what portion). It holds no state of its own: amounts and
 * percentages live in the form, and each person's share shown here is calculated the same way
 * as when the expense is saved, so what you see is what's stored.
 */
export default function SplitSelector({
  splitType, onSplitTypeChange, amount, currency, participants, members, currentUserId,
  amounts, onAmountsChange, percentages, onPercentagesChange,
}: SplitSelectorProps) {
  // Anyone just added to the split starts at an equal percentage (same rule the form saves with)
  const pct = withDefaultPercentages(participants, percentages);
  const exact = Object.fromEntries(participants.map((uid) => [uid, amounts[uid] || 0]));

  const shown = splitType === 'equal'
    ? splitAmount(amount, currency, { type: 'equal', participants })
    : splitType === 'percent'
      ? splitAmount(amount, currency, { type: 'percent', basisPoints: toBasisPoints(pct) })
      : exact;

  const exactValidation = splitType === 'exact' ? validateExactSplit(exact, amount) : null;
  const pctValidation = splitType === 'percent' ? validatePercentages(pct) : null;

  const nameOf = (uid: string) => (uid === currentUserId ? 'You' : members[uid]?.displayName || 'Former member');
  const numberField = 'field !py-1.5 !px-2 text-sm text-right tabular-nums';

  return (
    <fieldset>
      <legend className="block text-sm font-medium text-fg-2 mb-1.5">How to split</legend>
      <div className="grid grid-cols-3 p-1 gap-1 rounded-xl bg-surface-muted mb-3" role="group">
        {SPLIT_TYPES.map((type) => (
          <button
            key={type.value}
            type="button"
            aria-pressed={splitType === type.value}
            onClick={() => onSplitTypeChange(type.value)}
            className={`px-2 py-1.5 text-sm font-medium rounded-lg transition-colors focus-ring ${
              splitType === type.value
                ? 'bg-surface text-fg shadow-sm'
                : 'text-fg-muted hover:text-fg'
            }`}
          >
            {type.label}
          </button>
        ))}
      </div>

      <ul className="rounded-xl border border-line divide-y divide-line">
        {participants.map((uid) => (
          <li key={uid} className="flex items-center justify-between gap-3 px-3 py-2">
            <span className="text-sm text-fg-2 truncate">{nameOf(uid)}</span>

            {splitType === 'equal' ? (
              <span className="text-sm font-semibold text-fg tabular-nums">
                {formatCurrency(shown[uid] || 0, currency)}
              </span>
            ) : splitType === 'exact' ? (
              <input
                type="number"
                inputMode="decimal"
                step={amountStep(currency)}
                min="0"
                value={amounts[uid] || ''}
                onChange={(e) => onAmountsChange({ ...exact, [uid]: parseFloat(e.target.value) || 0 })}
                aria-label={`Amount for ${nameOf(uid)}`}
                className={`${numberField} !w-28`}
                placeholder="0.00"
              />
            ) : (
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-fg-muted tabular-nums">
                  {formatCurrency(shown[uid] || 0, currency)}
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  max="100"
                  value={pct[uid] || ''}
                  onChange={(e) => onPercentagesChange({ ...pct, [uid]: parseFloat(e.target.value) || 0 })}
                  aria-label={`Percentage for ${nameOf(uid)}`}
                  className={`${numberField} !w-20`}
                  placeholder="0"
                />
                <span className="text-sm text-fg-muted">%</span>
              </div>
            )}
          </li>
        ))}
      </ul>

      {exactValidation && (
        <p className={`mt-2 text-sm ${exactValidation.valid ? 'text-positive' : 'text-danger'}`} aria-live="polite">
          {exactValidation.valid
            ? '✓ Adds up to the total'
            : exactValidation.difference > 0
              ? `${formatCurrency(exactValidation.difference, currency)} still to assign`
              : `${formatCurrency(Math.abs(exactValidation.difference), currency)} more than the total`}
        </p>
      )}
      {pctValidation && (
        <p className={`mt-2 text-sm ${pctValidation.valid ? 'text-positive' : 'text-danger'}`} aria-live="polite">
          {pctValidation.valid
            ? '✓ Adds up to 100%'
            : `Adds up to ${pctValidation.total.toFixed(1)}% — needs to be 100%`}
        </p>
      )}
    </fieldset>
  );
}
