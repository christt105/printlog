import type { ModelKind } from './ModelKind.ts';

export interface ModelSummary {
  id: number;
  name: string;
  /** Library-relative folder or file that defines the model, null for models created by hand. */
  folder: string | null;
  kind: ModelKind;
  status: string | null;
  tags: string[];
  fileCount: number;
  viewableFileCount: number;
  sliceCount: number;
  printCount: number;
  lastPrintedAt: string | null;
  /** Slices of the model that are neither discarded nor archived. */
  activeSliceCount: number;
  /** The most recent of the last print and the last active slice, null when neither exists. */
  lastActivityAt: string | null;
  /** The owner will never print this model. */
  archived: boolean;
  /** Most recent slice of the model with a thumbnail, to show as its picture. */
  thumbnailSliceId: number | null;
  /** Changes whenever the picture does, to build its URL; null without a thumbnail. */
  thumbnailVersion: string | null;
  /** True when the model has files and all of them are missing from the library. */
  missing: boolean;
}
