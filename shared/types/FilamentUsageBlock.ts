import type { ResultGrams } from './ResultGrams.ts';
import type { UsageBucket } from './UsageBucket.ts';

export interface FilamentUsageBlock {
  totalGrams: number;
  totalCost: number;
  prints: number;
  gramsByResult: ResultGrams;
  wastedGrams: number;
  wastedCost: number;
  byModel: UsageBucket[];
  bySeries: UsageBucket[];
}
