import type { PrintResult } from './PrintResult.ts';

export interface InventoryPrintUsage {
  printId: number;
  spoolId: number | null;
  startedAt: string;
  result: PrintResult | null;
  gramsUsed: number | null;
  estimatedGrams: number | null;
  modelId: number | null;
  modelName: string | null;
  seriesId: number | null;
  seriesName: string | null;
}
