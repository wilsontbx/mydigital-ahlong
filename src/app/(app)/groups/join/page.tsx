import { Suspense } from 'react';
import type { Metadata } from 'next';
import JoinGroupForm from '@/components/groups/JoinGroupForm';
import BackLink from '@/components/ui/BackLink';
import PageHeader from '@/components/ui/PageHeader';
import Card, { flushOnPhone } from '@/components/ui/Card';

export const metadata: Metadata = { title: 'Join a group' };

export default function JoinGroupPage() {
  return (
    <div className="max-w-md mx-auto">
      <BackLink href="/dashboard">Your groups</BackLink>
      <PageHeader title="Join a group" description="Enter or paste the code (or invite link) a friend shared." />
      <Card className={flushOnPhone}>
        {/* useSearchParams (for ?code= invite links) needs a Suspense boundary */}
        <Suspense>
          <JoinGroupForm />
        </Suspense>
      </Card>
    </div>
  );
}
