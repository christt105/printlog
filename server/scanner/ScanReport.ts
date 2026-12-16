/** Counters of one library scan. */
export interface ScanReport {
  gcodes: number;
  modelFiles: number;
  newSlices: number;
  movedSlices: number;
  missingSlices: number;
  duplicateGcodes: number;
  newModelFiles: number;
  movedModelFiles: number;
  missingModelFiles: number;
  newModels: number;
  renamedModels: number;
  /** Files read and hashed in this pass; zero when nothing changed. */
  hashed: number;
  /** Files waiting to keep their size and mtime long enough. */
  pending: number;
  linkChanges: number;
  /** Thumbnails drawn from the toolpaths of slices whose file has none. */
  previews: number;
  complete: boolean;
  durationMs: number;
}
