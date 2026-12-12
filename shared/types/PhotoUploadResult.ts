export interface PhotoUploadResult {
  id: string;
  /** Local naive time Immich recorded for the new asset, when known. */
  takenAt: string | null;
}
