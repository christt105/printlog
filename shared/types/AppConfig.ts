/** Response of `GET /api/config`. */
export interface AppConfig {
  immich: boolean;
  immichPublicUrl: string | null;
  fileBrowserBaseUrl: string | null;
  version: string;
}
