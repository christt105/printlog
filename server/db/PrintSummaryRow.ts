import type { PrintRow } from './PrintRow.ts';

export interface PrintSummaryRow extends PrintRow {
  effective_model_id: number | null;
  photo_count: number;
  cover_asset_id: string | null;
}
