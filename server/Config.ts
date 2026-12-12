export interface Config {
  port: number;
  dbPath: string;
  staticDir: string;
  libraryDir: string;
  modelDirs: string[];
  folderModelDirs: string[];
  /** Library-relative folders whose G-codes are archived. */
  archiveDirs: string[];
  scanIntervalSeconds: number;
  stableSeconds: number;
  immichUrl: string | null;
  immichApiKey: string | null;
  immichPublicUrl: string | null;
  immichAlbum: string;
  /** Skips every album call, for test servers pointed at a real Immich. */
  immichAlbumDisabled: boolean;
  fileBrowserBaseUrl: string | null;
  ntfyUrl: string | null;
  ntfyTopic: string | null;
  ntfyToken: string | null;
  publicUrl: string | null;
  reminderAfterHours: number;
  timeZone: string;
  version: string;
}
