const NOW = `(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`;

/** Schema migrations in order. Migration N brings `PRAGMA user_version` to N + 1. */
export const MIGRATIONS: string[] = [
  `
CREATE TABLE models (
  id          INTEGER PRIMARY KEY,
  name        TEXT NOT NULL,
  folder      TEXT UNIQUE,
  kind        TEXT NOT NULL DEFAULT 'model' CHECK (kind IN ('model', 'calibration')),
  source_url  TEXT,
  author      TEXT,
  license     TEXT,
  notes       TEXT NOT NULL DEFAULT '',
  tags        TEXT NOT NULL DEFAULT '[]',
  status      TEXT,
  created_at  TEXT NOT NULL DEFAULT ${NOW},
  updated_at  TEXT NOT NULL DEFAULT ${NOW}
);
CREATE TABLE model_files (
  id             INTEGER PRIMARY KEY,
  model_id       INTEGER REFERENCES models(id) ON DELETE SET NULL,
  path           TEXT UNIQUE NOT NULL,
  hash           TEXT NOT NULL,
  size           INTEGER,
  mtime_ms       INTEGER,
  ext            TEXT NOT NULL,
  missing_since  TEXT,
  first_seen     TEXT,
  last_seen      TEXT
);
CREATE INDEX model_files_model ON model_files(model_id);
CREATE INDEX model_files_hash ON model_files(hash);
CREATE TABLE slices (
  id                 INTEGER PRIMARY KEY,
  hash               TEXT UNIQUE NOT NULL,
  path               TEXT NOT NULL,
  file_name          TEXT NOT NULL,
  size               INTEGER,
  mtime_ms           INTEGER,
  sliced_at          TEXT,
  sliced_at_source   TEXT NOT NULL CHECK (sliced_at_source IN ('header', 'mtime')),
  slicer             TEXT,
  slicer_version     TEXT,
  objects            TEXT NOT NULL DEFAULT '[]',
  estimated_seconds  INTEGER,
  layer_count        INTEGER,
  layer_height       REAL,
  first_layer_height REAL,
  nozzle_temp        REAL,
  bed_temp           REAL,
  nozzle_diameter    REAL,
  filaments          TEXT NOT NULL DEFAULT '[]',
  total_grams        REAL,
  total_length_mm    REAL,
  total_cost         REAL,
  printer_profile    TEXT,
  process_profile    TEXT,
  thumbnail          BLOB,
  thumbnail_width    INTEGER,
  thumbnail_height   INTEGER,
  config             TEXT NOT NULL DEFAULT '{}',
  model_id           INTEGER REFERENCES models(id) ON DELETE SET NULL,
  model_link         TEXT NOT NULL DEFAULT 'none' CHECK (model_link IN ('auto', 'manual', 'none')),
  model_link_reason  TEXT,
  is_calibration     INTEGER NOT NULL DEFAULT 0,
  missing_since      TEXT,
  first_seen         TEXT,
  last_seen          TEXT,
  reminded_at        TEXT
);
CREATE INDEX slices_model ON slices(model_id);
CREATE INDEX slices_sliced_at ON slices(sliced_at);
CREATE TABLE series (
  id          INTEGER PRIMARY KEY,
  name        TEXT NOT NULL,
  goal        TEXT NOT NULL DEFAULT '',
  conclusion  TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL DEFAULT ${NOW},
  updated_at  TEXT NOT NULL DEFAULT ${NOW}
);
CREATE TABLE spools (
  id                  INTEGER PRIMARY KEY,
  brand               TEXT,
  material            TEXT NOT NULL,
  color               TEXT,
  color_hex           TEXT,
  initial_grams       REAL NOT NULL,
  spool_weight_grams  REAL,
  price               REAL,
  purchased_on        TEXT,
  notes               TEXT NOT NULL DEFAULT '',
  archived            INTEGER NOT NULL DEFAULT 0,
  created_at          TEXT NOT NULL DEFAULT ${NOW},
  updated_at          TEXT NOT NULL DEFAULT ${NOW}
);
CREATE TABLE prints (
  id           INTEGER PRIMARY KEY,
  slice_id     INTEGER REFERENCES slices(id) ON DELETE SET NULL,
  model_id     INTEGER REFERENCES models(id) ON DELETE SET NULL,
  series_id    INTEGER REFERENCES series(id) ON DELETE SET NULL,
  spool_id     INTEGER REFERENCES spools(id) ON DELETE SET NULL,
  started_at   TEXT NOT NULL,
  result       TEXT CHECK (result IN ('ok', 'partial', 'failed')),
  defects      TEXT NOT NULL DEFAULT '[]',
  rating       INTEGER CHECK (rating BETWEEN 1 AND 5),
  grams_used   REAL,
  notes        TEXT NOT NULL DEFAULT '',
  conclusion   TEXT NOT NULL DEFAULT '',
  code         TEXT UNIQUE,
  calibration  TEXT,
  created_at   TEXT NOT NULL DEFAULT ${NOW},
  updated_at   TEXT NOT NULL DEFAULT ${NOW}
);
CREATE INDEX prints_slice ON prints(slice_id);
CREATE INDEX prints_model ON prints(model_id);
CREATE INDEX prints_series ON prints(series_id);
CREATE INDEX prints_started_at ON prints(started_at);
CREATE TABLE print_photos (
  print_id  INTEGER NOT NULL REFERENCES prints(id) ON DELETE CASCADE,
  asset_id  TEXT NOT NULL,
  taken_at  TEXT,
  position  INTEGER NOT NULL,
  PRIMARY KEY (print_id, asset_id)
);
CREATE TABLE events (
  id           INTEGER PRIMARY KEY,
  occurred_at  TEXT NOT NULL,
  kind         TEXT NOT NULL,
  title        TEXT NOT NULL,
  notes        TEXT NOT NULL DEFAULT '',
  created_at   TEXT NOT NULL DEFAULT ${NOW},
  updated_at   TEXT NOT NULL DEFAULT ${NOW}
);
`,
  `
CREATE TABLE meta (
  key    TEXT PRIMARY KEY,
  value  TEXT NOT NULL
);
`,
  `
CREATE TABLE imports (
  source       TEXT PRIMARY KEY,
  kind         TEXT NOT NULL,
  target_id    INTEGER NOT NULL,
  imported_at  TEXT NOT NULL DEFAULT ${NOW}
);
`,
  `
ALTER TABLE slices ADD COLUMN discarded_at TEXT;
`,
  `
ALTER TABLE models ADD COLUMN archived_at TEXT;
`,
  `
ALTER TABLE slices ADD COLUMN thumbnail_render INTEGER;
`,
  `
ALTER TABLE slices ADD COLUMN preview_checked INTEGER;
ALTER TABLE slices ADD COLUMN embedded_replaced INTEGER NOT NULL DEFAULT 0;
UPDATE slices SET preview_checked = thumbnail_render;
`,
];
