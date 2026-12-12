export interface InventoryUsageRow {
  id: number;
  spool_id: number | null;
  started_at: string;
  result: 'ok' | 'partial' | 'failed' | null;
  grams_used: number | null;
  estimated_grams: number | null;
  model_id: number | null;
  model_name: string | null;
  series_id: number | null;
  series_name: string | null;
}
