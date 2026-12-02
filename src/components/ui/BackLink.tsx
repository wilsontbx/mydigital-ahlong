import Link from 'next/link';

export default function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1 -ml-1 px-1 py-0.5 rounded-md text-sm font-medium text-fg-muted hover:text-fg transition-colors focus-ring mb-3"
    >
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
      </svg>
      <span className="truncate max-w-[16rem]">{children}</span>
    </Link>
  );
}
