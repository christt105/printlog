/** What a calibration print tested and which value was chosen. */
export interface PrintCalibration {
  parameter: string;
  from: number | null;
  to: number | null;
  chosen: number | null;
  unit: string | null;
}
