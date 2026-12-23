import type { ModelLink } from './ModelLink.ts';
import type { ModelSummary } from './ModelSummary.ts';
import type { PrintSummary } from './PrintSummary.ts';
import type { SliceFilament } from './SliceFilament.ts';

/** Response of `GET /api/slices/:id`: every stored column except the thumbnail bytes. */
export interface SliceDetail {
  id: number;
  hash: string;
  path: string;
  fileName: string;
  size: number | null;
  mtimeMs: number | null;
  slicedAt: string;
  slicedAtSource: 'header' | 'mtime';
  slicer: string | null;
  slicerVersion: string | null;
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
  hasThumbnail: boolean;
  /** Changes whenever the picture does, to build its URL; null without a thumbnail. */
  thumbnailVersion: string | null;
  thumbnailWidth: number | null;
  thumbnailHeight: number | null;
  /** The thumbnail was drawn by printlog from the toolpaths because the file has none, or has one that shows an open part closed. */
  thumbnailGenerated: boolean;
  config: Record<string, string>;
  modelId: number | null;
  modelLink: ModelLink;
  modelLinkReason: string | null;
  isCalibration: boolean;
  missingSince: string | null;
  firstSeen: string | null;
  lastSeen: string | null;
  remindedAt: string | null;
  discarded: boolean;
  archived: boolean;
  model: ModelSummary | null;
  prints: PrintSummary[];
}
