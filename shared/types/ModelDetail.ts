import type { ModelFile } from './ModelFile.ts';
import type { ModelSummary } from './ModelSummary.ts';
import type { PrintSummary } from './PrintSummary.ts';
import type { SliceSummary } from './SliceSummary.ts';

/** Response of `GET /api/models/:id`. */
export interface ModelDetail extends ModelSummary {
  sourceUrl: string | null;
  author: string | null;
  license: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
  files: ModelFile[];
  slices: SliceSummary[];
  prints: PrintSummary[];
}
