import { formatCost, formatGrams } from '../../../shared/format.ts';
import type { UsageBucket } from '../../../shared/types/UsageBucket.ts';

interface Props {
  buckets: UsageBucket[];
  /** Hash path of a bucket's page, when it has one. */
  hrefOf?: (bucket: UsageBucket) => string | null;
  showCost?: boolean;
}

/** Horizontal bars of grams (and cost) per bucket, scaled to the biggest one. */
export function UsageBars({ buckets, hrefOf, showCost = true }: Props) {
  const max = Math.max(1, ...buckets.map((b) => b.grams));
  return (
    <ul class="usage-bars">
      {buckets.map((b) => {
        const href = hrefOf?.(b) ?? null;
        const name = href ? <a href={`#${href}`}>{b.name}</a> : <span>{b.name}</span>;
        return (
          <li key={`${b.id ?? 'x'}-${b.name}`}>
            <div class="usage-row">
              <span class="usage-name">{name}</span>
              <span class="usage-value">
                {formatGrams(b.grams)}
                {showCost && <span class="muted"> · {formatCost(b.cost)}</span>}
              </span>
            </div>
            <div class="usage-track">
              <div class="usage-fill" style={{ width: `${Math.max(2, (b.grams / max) * 100)}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
