import type { UsageBucket } from '../types/UsageBucket.ts';

/**
 * Keeps the `limit` buckets with the most grams and folds the rest into one "Otros" bucket.
 * Buckets are expected sorted by grams descending, as `filamentUsage` returns them.
 */
export function topBuckets(buckets: readonly UsageBucket[], limit: number): UsageBucket[] {
  if (buckets.length <= limit) return [...buckets];
  const rest = buckets.slice(limit);
  const others: UsageBucket = {
    id: null,
    name: 'Otros',
    grams: rest.reduce((sum, b) => sum + b.grams, 0),
    cost: rest.reduce((sum, b) => sum + b.cost, 0),
    prints: rest.reduce((sum, b) => sum + b.prints, 0),
  };
  return [...buckets.slice(0, limit), others];
}
