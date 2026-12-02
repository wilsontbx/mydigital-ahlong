'use client';

import { use } from 'react';
import BackLink from '@/components/ui/BackLink';
import NotFound from '@/components/ui/NotFound';
import Card, { flushOnPhone } from '@/components/ui/Card';
import { useGroup } from '@/lib/hooks/useGroup';
import ExpenseForm from '@/components/expenses/ExpenseForm';
import { PageSpinner } from '@/components/ui/Spinner';
import { routes } from '@/lib/routes';

/** A `?date=` worth using: a real yyyy-MM-dd, and on the trip when it has dates. */
function startDate(date: string | string[] | undefined, tripStart?: string, tripEnd?: string): string | undefined {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return undefined;
  if (tripStart && tripEnd && (date < tripStart || date > tripEnd)) return undefined;
  return date;
}

export default function NewExpensePage({
  params,
  searchParams,
}: {
  params: Promise<{ groupId: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { groupId } = use(params);
  const { date } = use(searchParams);
  const { group, loading } = useGroup(groupId);

  if (loading) {
    return <PageSpinner />;
  }

  if (!group) {
    return <NotFound />;
  }

  return (
    <div className="max-w-xl mx-auto">
      <BackLink href={routes.group(groupId)}>{group.name}</BackLink>
      <h1 className="text-2xl font-bold tracking-tight text-fg mb-5">Add expense</h1>
      <Card className={flushOnPhone}>
        <ExpenseForm group={group} groupId={groupId} initialDate={startDate(date, group.startDate, group.endDate)} />
      </Card>
    </div>
  );
}
