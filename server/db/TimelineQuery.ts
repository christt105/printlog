import type { PrintResult } from '../../shared/types/PrintResult.ts';

/** Filters of `GET /api/timeline`. */
export interface TimelineQuery {
  q: string;
  kind: 'all' | 'prints' | 'slices' | 'unprinted' | 'discarded' | 'archived' | 'events';
  /** `pending` matches prints without a result yet. */
  result: PrintResult | 'pending' | null;
  modelId: number | null;
  seriesId: number | null;
  calibration: boolean;
  limit: number;
  /** Only items dated strictly before this local naive date time. */
  before: string | null;
}
