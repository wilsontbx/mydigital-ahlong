import { personColor } from '@/lib/utils/colors';

const SIZES = {
  xs: 'h-5 w-5 text-[9px]',
  sm: 'h-7 w-7 text-[11px]',
  md: 'h-9 w-9 text-sm',
  lg: 'h-14 w-14 text-xl',
};

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}

export default function Avatar({
  uid, name, memberIds, size = 'sm', ring = false, className = '',
}: {
  uid: string;
  name: string;
  memberIds?: string[];
  size?: keyof typeof SIZES;
  /** Adds a ring in the surface colour — use when avatars overlap. */
  ring?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`${SIZES[size]} shrink-0 rounded-full inline-flex items-center justify-center font-bold text-white select-none ${
        ring ? 'ring-2 ring-surface' : ''
      } ${className}`}
      style={{ backgroundColor: personColor(uid, memberIds) }}
      title={name}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

/** Overlapping avatars, e.g. group members. */
export function AvatarStack({
  ids, names, memberIds, max = 5, size = 'sm', ringClass = 'ring-surface',
}: {
  ids: string[];
  names: Record<string, string>;
  memberIds?: string[];
  max?: number;
  size?: keyof typeof SIZES;
  /** Ring colour class, so the stack reads on coloured backgrounds too. */
  ringClass?: string;
}) {
  const shown = ids.slice(0, max);
  const extra = ids.length - shown.length;
  return (
    <span className="inline-flex items-center -space-x-1.5" aria-label={`${ids.length} members`}>
      {shown.map((id) => (
        <Avatar key={id} uid={id} name={names[id] || '?'} memberIds={memberIds} size={size} className={`ring-2 ${ringClass}`} />
      ))}
      {extra > 0 && (
        <span className={`${SIZES[size]} rounded-full inline-flex items-center justify-center font-bold bg-surface-muted text-fg-2 ring-2 ${ringClass}`} aria-hidden>
          +{extra}
        </span>
      )}
    </span>
  );
}
