/** Calibration fields as typed, before they are parsed into numbers. */
export interface CalibrationDraft {
  parameter: string;
  from: string;
  to: string;
  chosen: string;
  unit: string;
}
