export interface PhotoResolution {
  assetId: string | null;
  /** Naive local time the photo was taken, from Immich or the file's EXIF. */
  takenAt: string | null;
  how: string;
}
