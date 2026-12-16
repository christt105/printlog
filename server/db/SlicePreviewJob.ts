/** A slice whose thumbnail has to be drawn from its toolpaths. */
export interface SlicePreviewJob {
  id: number;
  path: string;
  config: string;
  nozzle_diameter: number | null;
}
