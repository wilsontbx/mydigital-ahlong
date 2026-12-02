import type { Metadata } from 'next';
import CreateGroupForm from '@/components/groups/CreateGroupForm';
import BackLink from '@/components/ui/BackLink';
import PageHeader from '@/components/ui/PageHeader';
import Card, { flushOnPhone } from '@/components/ui/Card';

export const metadata: Metadata = { title: 'New group' };

export default function NewGroupPage() {
  return (
    <div className="max-w-lg mx-auto">
      <BackLink href="/dashboard">Your groups</BackLink>
      <PageHeader title="New group" description="You can change any of this later." />
      <Card className={flushOnPhone}>
        <CreateGroupForm />
      </Card>
    </div>
  );
}
