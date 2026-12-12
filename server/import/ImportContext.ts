import type { ImportOptions } from './ImportOptions.ts';
import type { ImportReport } from './ImportReport.ts';
import type { PhotoResolution } from './PhotoResolution.ts';

export interface ImportContext {
  options: ImportOptions;
  report: ImportReport;
  /** Model note name to the model id it resolved to (null when only simulated by a dry run). */
  modelIds: Map<string, number | null>;
  photos: Map<string, PhotoResolution>;
  say: (line: string) => void;
}
