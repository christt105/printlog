import type { ModelRef } from './ModelRef.ts';
import type { PrintSummary } from './PrintSummary.ts';
import type { SliceSummary } from './SliceSummary.ts';

/** One entry of `GET /api/timeline`: a print, or a slice shown on its own. */
export interface TimelineItem {
  type: 'print' | 'slice';
  /** Local naive date the item is sorted by: the print's start or the slice time. */
  date: string;
  print: PrintSummary | null;
  slice: SliceSummary | null;
  model: ModelRef | null;
}
