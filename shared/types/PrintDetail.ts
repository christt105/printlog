import type { PrintCalibration } from './PrintCalibration.ts';
import type { PrintPhoto } from './PrintPhoto.ts';
import type { PrintSummary } from './PrintSummary.ts';

/** Response of `GET /api/prints/:id`. */
export interface PrintDetail extends PrintSummary {
  conclusion: string;
  calibration: PrintCalibration | null;
  photos: PrintPhoto[];
  createdAt: string;
  updatedAt: string;
}
