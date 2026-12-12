import type { PrintCalibration } from './PrintCalibration.ts';
import type { PrintPhoto } from './PrintPhoto.ts';
import type { PrintSummary } from './PrintSummary.ts';
import type { SpoolRef } from './SpoolRef.ts';

/** Response of `GET /api/prints/:id`. */
export interface PrintDetail extends PrintSummary {
  conclusion: string;
  calibration: PrintCalibration | null;
  photos: PrintPhoto[];
  spool: SpoolRef | null;
  createdAt: string;
  updatedAt: string;
}
