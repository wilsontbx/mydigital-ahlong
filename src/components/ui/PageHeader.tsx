import { type ReactNode } from 'react';

export default function PageHeader({
  title, description, action,
}: { title: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-fg truncate">{title}</h1>
        {description && <p className="text-sm text-fg-muted mt-1">{description}</p>}
      </div>
      {action}
    </div>
  );
}
