export interface Config {
  port: number;
  dbPath: string;
  staticDir: string;
  libraryDir: string;
  modelDirs: string[];
  folderModelDirs: string[];
  scanIntervalSeconds: number;
  stableSeconds: number;
  immichUrl: string | null;
  immichApiKey: string | null;
  immichPublicUrl: string | null;
  immichAlbum: string;
  fileBrowserBaseUrl: string | null;
  ntfyUrl: string | null;
  ntfyTopic: string | null;
  ntfyToken: string | null;
  timeZone: string;
  version: string;
}
