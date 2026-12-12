import type { PrintCalibration } from './PrintCalibration.ts';
import type { PrintSummary } from './PrintSummary.ts';

/** An entry of `GET /api/calibrations`: a print that tested a printer setting. */
export interface CalibrationEntry {
  print: PrintSummary;
  calibration: PrintCalibration;
}
