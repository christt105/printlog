export interface ModelFileRow {
  id: number;
  model_id: number | null;
  path: string;
  hash: string;
  size: number | null;
  mtime_ms: number | null;
  ext: string;
  missing_since: string | null;
  first_seen: string | null;
  last_seen: string | null;
}
