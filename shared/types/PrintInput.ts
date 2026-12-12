import type { DefectId } from './DefectId.ts';
import type { PrintCalibration } from './PrintCalibration.ts';
import type { PrintResult } from './PrintResult.ts';

/** Body of `POST /api/prints` and `PUT /api/prints/:id`. When `gramsUsed` is null the slice estimate counts. */
export interface PrintInput {
  sliceId: number | null;
  /** Only stored when `sliceId` is null: a sliced print takes its model from the slice. */
  modelId: number | null;
  seriesId: number | null;
  spoolId: number | null;
  /** Local naive `YYYY-MM-DDTHH:MM:SS`. */
  startedAt: string;
  result: PrintResult | null;
  defects: DefectId[];
  rating: number | null;
  gramsUsed: number | null;
  notes: string;
  conclusion: string;
  calibration: PrintCalibration | null;
}
