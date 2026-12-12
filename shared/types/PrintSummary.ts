import type { DefectId } from './DefectId.ts';
import type { ModelRef } from './ModelRef.ts';
import type { PrintResult } from './PrintResult.ts';
import type { SeriesRef } from './SeriesRef.ts';
import type { SliceSummary } from './SliceSummary.ts';

export interface PrintSummary {
  id: number;
  startedAt: string;
  result: PrintResult | null;
  defects: DefectId[];
  rating: number | null;
  gramsUsed: number | null;
  notes: string;
  code: string | null;
  sliceId: number | null;
  spoolId: number | null;
  /** First linked Immich asset, to show as a thumbnail. */
  coverAssetId: string | null;
  photoCount: number;
  slice: SliceSummary | null;
  /** The print's own model, or its slice's model. */
  model: ModelRef | null;
  series: SeriesRef | null;
}
