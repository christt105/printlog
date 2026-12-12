import type { SliceFilament } from '../../shared/types/SliceFilament.ts';
import type { GcodeThumbnail } from './GcodeThumbnail.ts';

/** Everything printlog extracts from a sliced G-code file. Unknown values are null. */
export interface ParsedGcode {
  slicer: string | null;
  slicerVersion: string | null;
  /** Local naive `YYYY-MM-DDTHH:MM:SS` from the slicer header, null when the header has no date. */
  slicedAt: string | null;
  /** Unique object names in order of appearance. */
  objects: string[];
  estimatedSeconds: number | null;
  layerCount: number | null;
  layerHeight: number | null;
  firstLayerHeight: number | null;
  nozzleTemp: number | null;
  bedTemp: number | null;
  nozzleDiameter: number | null;
  filaments: SliceFilament[];
  totalGrams: number | null;
  totalLengthMm: number | null;
  totalCost: number | null;
  printerProfile: string | null;
  processProfile: string | null;
  /** The largest PNG thumbnail embedded in the file. */
  thumbnail: GcodeThumbnail | null;
  /** The slicer's full configuration block, key to raw value. */
  config: Record<string, string>;
}
