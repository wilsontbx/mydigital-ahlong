import Card from '@/components/ui/Card';
import { formatRate, type CashPocket } from '@/lib/utils/cashWallet';
import { getCurrencyInfo } from '@/lib/utils/currencies';
import { formatCurrency } from '@/lib/utils/currency';
import type { Group } from '@/lib/types';

/**
 * What came in and out of one currency, and the rate you really got — one line, plus a warning
 * when you've spent more than you added. `onHero` sets it in white for the Cash page header.
 */
export function PocketStats({ pocket: p, group, onHero = false }: { pocket: CashPocket; group: Group; onHero?: boolean }) {
  // Untracked spending found by counting counts as spent
  const spent = p.spent - Math.min(0, p.adjusted);
  const muted = onHero ? 'text-white/75' : 'text-fg-muted';
  const strong = onHero ? 'text-white' : 'text-fg';

  return (
    <>
      <p className={`text-xs tabular-nums ${muted}`}>
        Added <span className={`font-semibold ${strong}`}>{formatCurrency(p.added, p.currency)}</span>
        {' · '}Spent <span className={`font-semibold ${strong}`}>{formatCurrency(spent, p.currency)}</span>
        {p.avgRate !== null && (
          <span className="whitespace-nowrap"> · 1 {group.currency} = {formatRate(1 / p.avgRate)} {p.currency}</span>
        )}
      </p>
      {p.balance < 0 && (
        <p className={`mt-1 text-xs font-medium ${onHero ? 'text-white' : 'text-danger'}`}>
          You’ve spent more {p.currency} than you added. Add a top-up you missed, or count your cash.
        </p>
      )}
    </>
  );
}

/** Cash held in one currency — shown per currency when you carry more than one. */
export default function CashPocketCard({ pocket: p, group }: { pocket: CashPocket; group: Group }) {
  const info = getCurrencyInfo(p.currency);

  return (
    <Card padding="sm">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-xs font-semibold text-fg-muted truncate">
          <span aria-hidden>{info?.flag}</span> {p.currency}{info && ` · ${info.name}`}
        </p>
        {p.currency !== group.currency && p.valueRate !== null && (
          <p className="text-xs text-fg-muted tabular-nums shrink-0">≈ {formatCurrency(p.balance * p.valueRate, group.currency)}</p>
        )}
      </div>
      <p className={`text-2xl font-bold tabular-nums mt-0.5 mb-1 ${p.balance < 0 ? 'text-danger' : 'text-fg'}`}>
        {formatCurrency(p.balance, p.currency)}
      </p>
      <PocketStats pocket={p} group={group} />
    </Card>
  );
}
