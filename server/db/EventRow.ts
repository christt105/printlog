export interface EventRow {
  id: number;
  occurred_at: string;
  kind: 'maintenance' | 'calibration' | 'mod' | 'other';
  title: string;
  notes: string;
  created_at: string;
  updated_at: string;
}
