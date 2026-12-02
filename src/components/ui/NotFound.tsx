import Link from 'next/link';
import { buttonClasses } from './Button';

/** Shown when a group or expense can't be loaded — usually a stale link or removed access. */
export default function NotFound({
  title = 'Group not found',
  description = "It may have been deleted, or you're no longer a member.",
  href = '/dashboard',
  linkLabel = 'Back to your groups',
}: { title?: string; description?: string; href?: string; linkLabel?: string }) {
  return (
    <div className="text-center py-20 px-4">
      <div className="text-4xl mb-3" aria-hidden>🔍</div>
      <h1 className="text-lg font-semibold text-fg">{title}</h1>
      <p className="text-sm text-fg-muted mt-1 max-w-sm mx-auto">{description}</p>
      <Link href={href} className={buttonClasses('secondary', 'md', 'mt-5')}>
        {linkLabel}
      </Link>
    </div>
  );
}
