'use client';

import { use, useState } from 'react';
import { useRouter } from 'next/navigation';
import BackLink from '@/components/ui/BackLink';
import NotFound from '@/components/ui/NotFound';
import Card, { flushOnPhone } from '@/components/ui/Card';
import { useGroup } from '@/lib/hooks/useGroup';
import { useExpense } from '@/lib/hooks/useExpenses';
import ExpenseForm from '@/components/expenses/ExpenseForm';
import DeleteExpenseButton from '@/components/expenses/DeleteExpenseButton';
import { PageSpinner } from '@/components/ui/Spinner';
import { routes } from '@/lib/routes';

/** Only return to pages inside this group, so a crafted `?from=` can't send people elsewhere. */
function safeReturnPath(from: string | string[] | undefined, groupId: string): string | null {
  const base = routes.group(groupId);
  if (typeof from !== 'string') return null;
  return from === base || from.startsWith(`${base}/`) ? from : null;
}

export default function EditExpensePage({
  params,
  searchParams,
}: {
  params: Promise<{ groupId: string; expenseId: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { groupId, expenseId } = use(params);
  const { from } = use(searchParams);
  const { group, loading: groupLoading } = useGroup(groupId);
  const { expense, loading: expenseLoading } = useExpense(groupId, expenseId);
  const returnTo = safeReturnPath(from, groupId) || routes.group(groupId);
  const router = useRouter();
  // Set while deleting: the expense vanishes from the listener, and that's not "not found"
  const [leaving, setLeaving] = useState(false);
  const returnLabel = returnTo.endsWith('/reports') ? 'Reports' : returnTo.endsWith('/cash') ? 'Cash' : group?.name;

  if (groupLoading || expenseLoading || (leaving && !expense)) {
    return <PageSpinner />;
  }

  if (!group) {
    return <NotFound />;
  }

  if (!expense) {
    return (
      <NotFound
        title="Expense not found"
        description="It may have been deleted by someone in the group."
        href={returnTo}
        linkLabel={`Back to ${returnLabel}`}
      />
    );
  }

  return (
    <div className="max-w-xl mx-auto">
      <BackLink href={returnTo}>{returnLabel}</BackLink>
      <h1 className="text-2xl font-bold tracking-tight text-fg mb-5">Edit expense</h1>
      {/* key ensures the form re-initialises if a different expense is loaded */}
      <Card className={flushOnPhone}>
        <ExpenseForm key={expense.id} group={group} groupId={groupId} expense={expense} returnTo={returnTo} />
      </Card>
      <div className="mt-4 flex justify-center">
        <DeleteExpenseButton
          expense={expense}
          groupId={groupId}
          currency={group.currency}
          variant="link"
          onDeleting={() => setLeaving(true)}
          onDeleted={() => router.replace(returnTo)}
        />
      </div>
    </div>
  );
}
