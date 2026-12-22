/** A slice whose thumbnail may have to be drawn from its toolpaths. */
export interface SlicePreviewJob {
  id: number;
  path: string;
  config: string;
  nozzle_diameter: number | null;
  has_thumbnail: number;
  /** Renderer version that drew the current thumbnail, null when it is the embedded one or there is none. */
  thumbnail_render: number | null;
}
