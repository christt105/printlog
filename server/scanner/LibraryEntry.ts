/** A file found while walking the library. */
export interface LibraryEntry {
  /** Library-relative path with forward slashes. */
  path: string;
  absPath: string;
  size: number;
  mtimeMs: number;
  /** Lowercase extension without the dot. */
  ext: string;
}
