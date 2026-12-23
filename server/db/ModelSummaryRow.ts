import type { ModelRow } from './ModelRow.ts';

export interface ModelSummaryRow extends ModelRow {
  file_count: number;
  present_file_count: number;
  viewable_file_count: number;
  slice_count: number;
  print_count: number;
  last_printed_at: string | null;
  active_slice_count: number;
  last_active_slice_at: string | null;
  thumbnail_slice_id: number | null;
  thumbnail_hash: string | null;
  thumbnail_render: number | null;
}
