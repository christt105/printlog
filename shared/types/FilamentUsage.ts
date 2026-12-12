import type { FilamentUsageBlock } from './FilamentUsageBlock.ts';
import type { SpoolUsage } from './SpoolUsage.ts';

export interface FilamentUsage {
  overall: FilamentUsageBlock;
  perSpool: SpoolUsage[];
  unassignedGrams: number;
  unassignedPrints: number;
}
