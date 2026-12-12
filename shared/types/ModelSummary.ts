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
  /** Most recent slice of the model with a thumbnail, to show as its picture. */
  thumbnailSliceId: number | null;
  /** True when the model has files and all of them are missing from the library. */
  missing: boolean;
}
