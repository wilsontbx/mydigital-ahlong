export default function Logo({ size = 'md' }: { size?: 'md' | 'lg' }) {
  const box = size === 'lg' ? 'h-10 w-10 text-lg' : 'h-7 w-7 text-sm';
  const text = size === 'lg' ? 'text-2xl' : 'text-base';
  return (
    <span className="inline-flex items-center gap-2">
      <span
        className={`${box} inline-flex items-center justify-center rounded-lg bg-accent-solid text-on-accent font-bold shadow-sm`}
        aria-hidden
      >
        AL
      </span>
      <span className={`${text} font-bold tracking-tight text-fg`}>Ah Long</span>
    </span>
  );
}
