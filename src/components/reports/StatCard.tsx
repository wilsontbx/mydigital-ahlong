interface StatCardProps {
  label: string;
  value: string;
  subtext?: string;
}

/** One figure in the Reports stats panel — the panel draws the lines between them. */
export default function StatCard({ label, value, subtext }: StatCardProps) {
  return (
    <div className="bg-surface p-3.5 sm:p-4 min-w-0">
      <p className="text-xs text-fg-muted truncate">{label}</p>
      <p className="mt-0.5 text-lg sm:text-xl font-bold text-fg truncate leading-tight tabular-nums">{value}</p>
      {subtext && <p className="text-xs text-fg-muted mt-0.5 truncate">{subtext}</p>}
    </div>
  );
}
