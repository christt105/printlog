export interface ScannerOptions {
  /** Absolute path of the library root. */
  libraryDir: string;
  /** Library-relative dirs scanned for model files. */
  modelDirs: string[];
  /** Model dirs where each first-level folder is one model. */
  folderModelDirs: string[];
  /** How long a new or changed file must keep its size and mtime before it is read. */
  stableSeconds: number;
  /** Time zone of the naive local timestamps. */
  timeZone: string;
  /** Clock in epoch milliseconds, injectable for tests. */
  now?: () => number;
  log?: (message: string) => void;
}
