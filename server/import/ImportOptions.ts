import type { Database } from '../db/Database.ts';
import type { Stores } from '../db/Stores.ts';
import type { ImmichLookup } from './ImmichLookup.ts';

export interface ImportOptions {
  db: Database;
  stores: Stores;
  /** Absolute path of the library root, where print photos live under the note's `carpeta`. */
  libraryDir: string;
  immich: ImmichLookup | null;
  /** Folder with the print notes. */
  printsDir: string;
  /** Folder with the model notes. */
  modelsDir: string;
  /** Photo file name to Immich asset id. */
  photoMap?: Record<string, string>;
  /** Upload photos that cannot be found in Immich. */
  uploadMissing?: boolean;
  /** Report what would happen and write nothing. */
  dryRun?: boolean;
  /** Do not add linked photos to the Immich album. */
  noAlbum?: boolean;
  log?: (line: string) => void;
}
