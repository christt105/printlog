export interface PrintRow {
  id: number;
  slice_id: number | null;
  model_id: number | null;
  series_id: number | null;
  spool_id: number | null;
  started_at: string;
  result: 'ok' | 'partial' | 'failed' | null;
  defects: string;
  rating: number | null;
  grams_used: number | null;
  notes: string;
  conclusion: string;
  code: string | null;
  calibration: string | null;
  created_at: string;
  updated_at: string;
}
