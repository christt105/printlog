import type { ModelRef } from './ModelRef.ts';
import type { PrinterEvent } from './PrinterEvent.ts';
import type { PrintSummary } from './PrintSummary.ts';
import type { SliceSummary } from './SliceSummary.ts';

/** One entry of `GET /api/timeline`: a print, a slice shown on its own or a maintenance event. */
export interface TimelineItem {
  type: 'print' | 'slice' | 'event';
  /** Local naive date the item is sorted by: the print's start, the slice time or the event time. */
  date: string;
  print: PrintSummary | null;
  slice: SliceSummary | null;
  event: PrinterEvent | null;
  model: ModelRef | null;
}
