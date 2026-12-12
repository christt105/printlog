import type { DefectId } from '../../../shared/types/DefectId.ts';
import type { PrintResult } from '../../../shared/types/PrintResult.ts';
import type { CalibrationDraft } from './CalibrationDraft.ts';
import type { PhotoChoice } from './PhotoChoice.ts';

/** Everything the print form edits, with numbers kept as typed. */
export interface PrintFormState {
  sliceId: number | null;
  /** Model of a print that has no slice. */
  modelId: number | null;
  seriesId: number | null;
  spoolId: number | null;
  startedAt: string;
  result: PrintResult | null;
  defects: DefectId[];
  rating: number | null;
  grams: string;
  notes: string;
  conclusion: string;
  calibrationOn: boolean;
  calibration: CalibrationDraft;
  photos: PhotoChoice[];
}
