# printlog

Self-hosted, mobile-first diary of 3D prints. printlog indexes a library folder of sliced G-code and model files (read-only), extracts everything the slicer wrote into each G-code (times, filament, temperatures, objects, thumbnail and the full settings), links every slice to its model and serves a web app to browse slices, models, prints and series.

## How the library is read

- Every `.gcode` file anywhere in the library is a slice. OrcaSlicer, PrusaSlicer, BambuStudio and Cura files are understood.
- Files with model extensions (`stl`, `3mf`, `obj`, `step`, `scad`, `fcstd`, ...) inside `MODEL_DIRS` are model files. In `FOLDER_MODEL_DIRS` each first-level folder is one model; elsewhere each viewable file is its own model.
- Files are identified by the SHA-256 of their content, so renaming or moving a file keeps its history. Files that disappear are flagged as missing, never deleted. New or changed files are only read once their size and modification time have been stable for `STABLE_SECONDS`, so files still being copied over Samba are skipped.
- Each slice is linked automatically to a model by object name, file name or folder name. A link set by hand is never overwritten.
- Calibration prints (OrcaSlicer `.drc` objects, towers, flow rate, retraction, temperature) are flagged.

The library is scanned at start and then every `SCAN_INTERVAL_SECONDS`. Nothing is ever written to it.

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `LIBRARY_DIR` | `/library` | Library root, mounted read-only. |
| `MODEL_DIRS` | `31.01_Source,31.02_Print_Ready` | Library-relative folders scanned for model files. |
| `FOLDER_MODEL_DIRS` | `31.02_Print_Ready` | Model folders where each first-level folder is one model. |
| `DATA_DIR` | `/data` | Where the SQLite database `printlog.db` lives. |
| `PORT` | `8080` | HTTP port. |
| `SCAN_INTERVAL_SECONDS` | `60` | Time between library scans. |
| `STABLE_SECONDS` | `60` | How long a new or changed file must stay unchanged before it is read. |
| `IMMICH_URL`, `IMMICH_API_KEY` | empty | Immich server for print photos. Disabled if either is empty. |
| `IMMICH_PUBLIC_URL` | `IMMICH_URL` | Base URL used to open a photo in Immich. |
| `IMMICH_ALBUM` | `Impresiones 3D` | Album that linked and uploaded photos are added to. |
| `IMMICH_ALBUM_DISABLED` | empty | `1` skips every album call (the album is neither created nor changed), for test servers pointed at a real Immich. |
| `FILEBROWSER_BASE_URL` | empty | URL that maps to the library root, to open a file's folder in a file browser. |
| `NTFY_URL`, `NTFY_TOPIC`, `NTFY_TOKEN` | empty | Optional ntfy reminders. |
| `PUBLIC_URL` | empty | Public base URL of printlog, used as the click target of reminders. |
| `REMINDER_AFTER_HOURS` | `6` | Hours after a slice is first seen before the reminder is sent. |
| `TZ` | `Europe/Madrid` | Time zone of the local times shown in the diary. |

## Docker Compose

```yaml
services:
  printlog:
    image: ghcr.io/christt105/printlog:latest
    network_mode: bridge
    restart: unless-stopped
    ports:
      - "8131:8080"
    environment:
      TZ: Europe/Madrid
      FILEBROWSER_BASE_URL: http://nas.example:8900/files/3D
      IMMICH_URL: http://immich.example:2283
      IMMICH_API_KEY: ${IMMICH_API_KEY}
    volumes:
      - /path/to/31_3D_Modeling_Printing:/library:ro
      - ./data:/data
```

The image runs as the `node` user (uid 1000), so `./data` must be writable by it.

## Importing the old Obsidian diary

A one-off importer reads the print and model notes of the old diary after the scanner has indexed the library (it runs one scan first if the database has no slices):

```
docker exec printlog node --disable-warning=ExperimentalWarning server/import-obsidian.ts \
  --prints <dir> --models <dir> [--photo-map <json>] [--upload-missing] [--dry-run] [--no-album]
```

It reads the same environment as the server (`DATA_DIR`, `LIBRARY_DIR`, `IMMICH_*`, `TZ`). Model notes fill empty fields of matching models and create the missing ones. Print notes become prints linked to a slice (by `gcode` name, else the latest slice of the note's model sliced by the print date) and to Immich photos (photo map, then EXIF time, then file name, optionally an upload). Photos are never copied. Re-running creates nothing new. `--dry-run` writes nothing and `--no-album` skips adding photos to the Immich album.

## Development

Requires Node.js 22.18 or newer (TypeScript runs directly through type stripping).

```
npm ci
npm run typecheck
npm test
npm run build
LIBRARY_DIR=/path/to/library DATA_DIR=./data npm run dev:server
npm run dev:web
```

`server/` holds the Hono API, the SQLite stores, the G-code parser and the library scanner, `shared/` the types and logic shared with the web app, and `web/` the Preact app built with Vite. The PWA icons in `web/public/` are drawn by `npm run icons` (`scripts/generate-icons.ts`, no dependencies); edit the shapes there and in `web/public/icon.svg` together. Test fixtures in `test/fixtures/` are real OrcaSlicer and Cura exports trimmed to their header, thumbnails, object markers, footer and settings.
