export interface ModelRow {
  id: number;
  name: string;
  folder: string | null;
  kind: 'model' | 'calibration';
  source_url: string | null;
  author: string | null;
  license: string | null;
  notes: string;
  tags: string;
  status: string | null;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
}
