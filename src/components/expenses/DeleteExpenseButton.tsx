'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { deleteExpense } from '@/lib/services/expenseService';
import { formatCurrency } from '@/lib/utils/currency';
import type { Expense } from '@/lib/types';

interface DeleteExpenseButtonProps {
  expense: Expense;
  groupId: string;
  currency: string;
  className?: string;
  /** 'chip' (default) for the expense row; 'link' for a quiet text button, e.g. under the edit form. */
  variant?: 'chip' | 'link';
  /** Just before deleting — e.g. so the edit page doesn't flash "not found" when the expense disappears. */
  onDeleting?: () => void;
  /** After it's deleted — e.g. to leave the edit page. */
  onDeleted?: () => void;
}

/** Delete action for an expense. Always asks for confirmation in a modal before deleting. */
export default function DeleteExpenseButton({ expense, groupId, currency, className = '', variant = 'chip', onDeleting, onDeleted }: DeleteExpenseButtonProps) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    if (!expense.id) return;
    setDeleting(true);
    onDeleting?.();
    try {
      await deleteExpense(groupId, expense.id);
      toast.success('Expense deleted');
      setConfirming(false);
      onDeleted?.();
    } catch {
      toast.error('Couldn’t delete the expense. Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setConfirming(true)}
        disabled={deleting}
        className={`inline-flex items-center gap-1.5 font-semibold rounded-lg text-danger disabled:opacity-50 transition-opacity focus-ring ${
          variant === 'link' ? 'text-sm px-3 h-10 hover:bg-danger-soft' : 'text-xs px-3 py-1.5 bg-danger-soft hover:opacity-90'
        } ${className}`}
      >
        <svg className={variant === 'link' ? 'h-4 w-4' : 'h-3.5 w-3.5'} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
        {variant === 'link' ? 'Delete expense' : 'Delete'}
      </button>

      <ConfirmDialog
        isOpen={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete this expense?"
        confirmLabel="Delete expense"
      >
        <p>
          <span className="font-semibold text-fg">{expense.description}</span>{' '}
          ({expense.base ? formatCurrency(expense.base.amount, currency) : formatCurrency(expense.amount, expense.currency)}) will be removed for everyone, and balances will be recalculated.
        </p>
        <p className="text-fg-muted">This can’t be undone.</p>
      </ConfirmDialog>
    </>
  );
}
