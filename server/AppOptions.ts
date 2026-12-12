import type { Stores } from './db/Stores.ts';
import type { ImmichClient } from './immich/ImmichClient.ts';

export interface AppOptions {
  stores: Stores;
  /** Absolute path of the library root that slice and model file paths are relative to. */
  libraryDir: string;
  /** Recomputes automatic slice links, used after a manual link is cleared. */
  relink: () => void;
  immich: ImmichClient | null;
  immichPublicUrl: string | null;
  fileBrowserBaseUrl: string | null;
  version: string;
}
