/** A photo being uploaded to Immich, or one that failed. */
export interface PhotoUpload {
  key: number;
  name: string;
  /** Sent fraction, 0 to 1. */
  fraction: number;
  error: string | null;
}
