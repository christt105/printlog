/** An Immich photo as the API returns it; `takenAt` is a naive local `YYYY-MM-DDTHH:MM:SS`. */
export interface ImmichAsset {
  id: string;
  takenAt: string;
  fileName: string;
}
