import type { LibraryEntry } from './LibraryEntry.ts';

export interface LibraryWalk {
  gcodes: LibraryEntry[];
  modelFiles: LibraryEntry[];
  /** False when some folder could not be read, so absent files must not be flagged missing. */
  complete: boolean;
}
