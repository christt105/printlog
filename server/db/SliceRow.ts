/** A `slices` row without the thumbnail bytes. */
export interface SliceRow {
  id: number;
  hash: string;
  path: string;
  file_name: string;
  size: number | null;
  mtime_ms: number | null;
  sliced_at: string;
  sliced_at_source: 'header' | 'mtime';
  slicer: string | null;
  slicer_version: string | null;
  objects: string;
  estimated_seconds: number | null;
  layer_count: number | null;
  layer_height: number | null;
  first_layer_height: number | null;
  nozzle_temp: number | null;
  bed_temp: number | null;
  nozzle_diameter: number | null;
  filaments: string;
  total_grams: number | null;
  total_length_mm: number | null;
  total_cost: number | null;
  printer_profile: string | null;
  process_profile: string | null;
  has_thumbnail: number;
  thumbnail_width: number | null;
  thumbnail_height: number | null;
  /** Version of the toolpath renderer that drew the thumbnail (or tried to); null for embedded thumbnails. */
  thumbnail_render: number | null;
  config: string;
  model_id: number | null;
  model_link: 'auto' | 'manual' | 'none';
  model_link_reason: string | null;
  is_calibration: number;
  missing_since: string | null;
  first_seen: string | null;
  last_seen: string | null;
  reminded_at: string | null;
  discarded_at: string | null;
  archived: number;
  print_count: number;
}
