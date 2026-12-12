import type { ParsedGcode } from '../gcode/ParsedGcode.ts';

/** What the scanner knows about a G-code file it has not seen before. */
export interface NewSlice {
  hash: string;
  path: string;
  fileName: string;
  size: number;
  mtimeMs: number;
  slicedAt: string;
  slicedAtSource: 'header' | 'mtime';
  isCalibration: boolean;
  parsed: ParsedGcode;
  now: string;
}
