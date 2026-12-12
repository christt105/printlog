import { formatCost, formatGrams, formatNumber } from '../../../shared/format.ts';
import type { SpoolSummary } from '../../../shared/types/SpoolSummary.ts';
import { pricePerKg, spoolTitle } from '../spoolText.ts';
import { SpoolBar } from './SpoolBar.tsx';
import { SpoolSwatch } from './SpoolSwatch.tsx';

/** A spool in the inventory: colour, name, how much is left and its price per kilo. */
export function SpoolCard({ spool }: { spool: SpoolSummary }) {
  const percentLeft = 100 - spool.percentUsed;
  const perKg = pricePerKg(spool.price, spool.initialGrams);
  return (
    <a class="card spool-card" href={`#/bobina/${spool.id}`}>
      <SpoolSwatch colorHex={spool.colorHex} />
      <div class="spool-card-body">
        <div class="item-title">{spoolTitle(spool)}</div>
        {spool.color && <div class="item-sub">{spool.color}</div>}
        <SpoolBar percentLeft={percentLeft} />
        <div class="spool-card-meta">
          <span class="spool-left">{formatGrams(Math.max(0, spool.remainingGrams))}</span>
          <span class="muted">
            {formatNumber(Math.max(0, percentLeft), 0)} % de {formatGrams(spool.initialGrams)}
          </span>
        </div>
        {perKg !== null && <div class="muted spool-card-price">{formatCost(perKg)}/kg</div>}
      </div>
    </a>
  );
}
