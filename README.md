# printlog

Self-hosted, mobile-first diary of 3D prints, for a printer with no network connection: slice in OrcaSlicer, drop the G-code on the NAS, print from the SD card and log the attempt from the phone. printlog indexes the library folder read-only, reads everything the slicer wrote into each G-code and links every slice to its model.

<table>
  <tr>
    <td width="33%" align="center"><img src="docs/screenshots/diary.png" alt="Diary timeline"><br><sub>Diary: prints, new slices and printer events by day</sub></td>
    <td width="33%" align="center"><img src="docs/screenshots/slice.png" alt="Slice page"><br><sub>Slice: thumbnail, slicer data and settings</sub></td>
    <td width="33%" align="center"><img src="docs/screenshots/toolpath.png" alt="Toolpath viewer, dark"><br><sub>Toolpath viewer with a layer slider (dark)</sub></td>
  </tr>
  <tr>
    <td width="33%" align="center"><img src="docs/screenshots/model-viewer.png" alt="STL viewer"><br><sub>Model files in a 3D viewer</sub></td>
    <td width="33%" align="center"><img src="docs/screenshots/compare.png" alt="Slice comparison"><br><sub>Compare the settings of two slices</sub></td>
    <td width="33%" align="center"><img src="docs/screenshots/register-print.png" alt="Register print form"><br><sub>Register a print in a few taps</sub></td>
  </tr>
  <tr>
    <td width="33%" align="center"><img src="docs/screenshots/series.png" alt="Series page"><br><sub>Series: attempts side by side</sub></td>
    <td width="33%" align="center"><img src="docs/screenshots/filament.png" alt="Filament tab, dark"><br><sub>Filament: spools and where it went (dark)</sub></td>
    <td width="33%" align="center"><img src="docs/screenshots/spool.png" alt="Spool page"><br><sub>Spool: remaining weight and cost</sub></td>
  </tr>
</table>

<sub>Screenshots use demo prints on a real library. The UI is in Spanish.</sub>

## Features

- **Diary:** one timeline of prints, slices not printed yet and printer events (maintenance, calibration, mods), grouped by day, with search and filters.
- **Slices:** thumbnail (drawn from the toolpaths when the G-code has none, or when it was printed open, as in vase mode, and the embedded one shows it closed), times, filament per extruder, profiles and the full settings block; toolpath viewer with a layer slider; side by side comparison of two slices.
- **Models:** every model folder or file with its slices, prints, source URL, author, license and notes; 3D viewer for STL, 3MF and OBJ.
- **Prints:** one entry per attempt with result, defects, rating, grams, spool, notes, conclusion and calibration values. Start one from a slice or from a photo (the latest slice before the photo is suggested).
- **Photos stay in Immich:** only asset ids are stored; thumbnails are proxied, photos taken during and after the print are suggested, and photos taken in the app are uploaded to an album.
- **Series:** several attempts with one goal (tuning retraction, versions of a part) side by side.
- **Filament:** spools with brand, material, colour, weight and price; each print subtracts its grams (the slice estimate unless edited), with remaining weight, cost and waste on failed prints.
- **Extras:** printer settings history from calibration prints and optional ntfy reminders to log how a slice turned out.

## Quick start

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

The image runs as the `node` user (uid 1000), so `./data` must be writable by it.

## How the library is read

- Every `.gcode` file anywhere in the library is a slice (OrcaSlicer, PrusaSlicer, BambuStudio and Cura).
- Model extensions (`stl`, `3mf`, `obj`, `step`, `scad`, `fcstd`, ...) inside `MODEL_DIRS` are model files. In `FOLDER_MODEL_DIRS` each first-level folder is one model; elsewhere each viewable file is its own model.
- Files are identified by the SHA-256 of their content, so renaming or moving keeps the history. Missing files are flagged, never deleted. New or changed files are read once stable for `STABLE_SECONDS`, so files still being copied over Samba are skipped.
- Each slice is linked to a model by object name, file name or folder name; a link set by hand is never overwritten.
- Calibration prints (OrcaSlicer `.drc` objects, towers, flow rate, retraction, temperature) are flagged.
- The library is scanned at start and every `SCAN_INTERVAL_SECONDS`. Nothing is ever written to it.

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `LIBRARY_DIR` | `/library` | Library root, mounted read-only. |
| `MODEL_DIRS` | `31.01_Source,31.02_Print_Ready` | Library-relative folders scanned for model files. |
| `FOLDER_MODEL_DIRS` | `31.02_Print_Ready` | Model folders where each first-level folder is one model. |
| `ARCHIVE_DIRS` | `31.09_Archivo` | Library-relative folders whose G-codes are archived: they leave the diary's "Sin imprimir" and never trigger reminders. |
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

## Immich

Create an API key with `asset.read`, `asset.view`, `asset.upload`, `album.read`, `album.create` and `albumAsset.create`.

## Importing the old Obsidian diary

A one-off importer reads the print and model notes of the old diary after the scanner has indexed the library (it runs one scan first if the database has no slices). It reads the same environment as the server.

```
docker exec printlog node --disable-warning=ExperimentalWarning server/import-obsidian.ts \
  --prints <dir> --models <dir> [--photo-map <json>] [--upload-missing] [--dry-run] [--no-album]
```

- Model notes fill empty fields of matching models and create the missing ones.
- Print notes become prints linked to a slice (by `gcode` name, else the latest slice of the note's model sliced by the print date) and to Immich photos (photo map, then EXIF time, then file name, optionally an upload). Photos are never copied.
- Re-running creates nothing new. `--dry-run` writes nothing; `--no-album` skips the Immich album.

## Releases

CI runs typecheck, tests and the build on every pull request and publishes `ghcr.io/christt105/printlog:pr-N`. A `vX.Y.Z` tag on `main` publishes `vX.Y.Z`, `vX.Y` and `latest`. The running version is shown in the app footer.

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

`server/` holds the Hono API, the SQLite stores, the G-code parser, the toolpath preview renderer and the library scanner, `shared/` the types and logic shared with the web app, and `web/` the Preact app built with Vite. The PWA icons in `web/public/` are drawn by `npm run icons` (`scripts/generate-icons.ts`, no dependencies); edit the shapes there and in `web/public/icon.svg` together. Test fixtures in `test/fixtures/` are real OrcaSlicer and Cura exports trimmed to their header, thumbnails, object markers, footer and settings.
