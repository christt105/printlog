import type { ModelLink } from './ModelLink.ts';

/** The slice fields lists and side by side comparisons need. */
export interface SliceSummary {
  id: number;
  fileName: string;
  path: string;
  slicedAt: string;
  slicer: string | null;
  objects: string[];
  estimatedSeconds: number | null;
  layerHeight: number | null;
  nozzleTemp: number | null;
  bedTemp: number | null;
  totalGrams: number | null;
  filamentTypes: string[];
  hasThumbnail: boolean;
  /** Changes whenever the picture does, to build its URL; null without a thumbnail. */
  thumbnailVersion: string | null;
  isCalibration: boolean;
  missing: boolean;
  modelId: number | null;
  modelLink: ModelLink;
  printCount: number;
  /** The owner will never print this slice. */
  discarded: boolean;
  /** The slice lives in an archive folder. */
  archived: boolean;
}
