export interface ImportReport {
  lines: string[];
  modelsCreated: number;
  modelsUpdated: number;
  printsCreated: number;
  printsSkipped: number;
  photosLinked: number;
  photosMissing: number;
  errors: number;
}
