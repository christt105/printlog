import type { FilamentUsageBlock } from './FilamentUsageBlock.ts';

export interface SpoolUsage extends FilamentUsageBlock {
  spoolId: number;
  archived: boolean;
  initialGrams: number;
  remainingGrams: number;
  percentUsed: number;
}
