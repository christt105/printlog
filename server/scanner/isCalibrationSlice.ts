import { fileStem } from './fileStem.ts';

const CALIBRATION_NAME = /tower|torre|flow.?rate|calib|retrac|temperat|pressure.?advance|max.?flow|vfa/i;

/** OrcaSlicer calibration objects end in `.drc`; other calibration prints are recognised by their file name. */
export function isCalibrationSlice(fileName: string, objects: string[]): boolean {
  return objects.some((o) => /\.drc$/i.test(o)) || CALIBRATION_NAME.test(fileStem(fileName));
}
