import { formatGrams } from '../../../shared/format.ts';
import type { SpoolSummary } from '../../../shared/types/SpoolSummary.ts';
import { Swatch } from './Swatch.tsx';

/** Colour swatch, name and remaining grams of a spool. */
export function SpoolLabel({ spool }: { spool: SpoolSummary }) {
  return (
    <>
      <Swatch color={spool.colorHex} />
      <span class="item-body">
        <span class="item-title">{[spool.material, spool.brand, spool.color].filter(Boolean).join(' · ')}</span>
        <span class="item-sub">quedan {formatGrams(Math.max(0, spool.remainingGrams))}</span>
      </span>
    </>
  );
}
