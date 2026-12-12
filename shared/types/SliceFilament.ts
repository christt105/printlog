/** One filament used by a slice, as reported by the slicer. Values are null when the slicer does not say. */
export interface SliceFilament {
  /** 1-based filament slot in the slicer project. */
  index: number;
  type: string | null;
  vendor: string | null;
  color: string | null;
  profile: string | null;
  grams: number | null;
  lengthMm: number | null;
  volumeCm3: number | null;
  cost: number | null;
  density: number | null;
  diameter: number | null;
}
