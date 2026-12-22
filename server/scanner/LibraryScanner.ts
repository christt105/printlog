import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join, posix } from 'node:path';
import { toLocalDateTime } from '../../shared/localDateTime.ts';
import type { Database } from '../db/Database.ts';
import type { ModelFileRow } from '../db/ModelFileRow.ts';
import { parseJson } from '../db/parseJson.ts';
import type { SliceLocation } from '../db/SliceLocation.ts';
import type { Stores } from '../db/Stores.ts';
import { parseGcode } from '../gcode/parseGcode.ts';
import { isOpenPart } from '../preview/isOpenPart.ts';
import { PREVIEW_VERSION, renderGcodePreview } from '../preview/renderGcodePreview.ts';
import { fileStem } from './fileStem.ts';
import { findAutoLink } from './findAutoLink.ts';
import { hashFile } from './hashFile.ts';
import { isCalibrationSlice } from './isCalibrationSlice.ts';
import type { LibraryEntry } from './LibraryEntry.ts';
import type { LinkCandidate } from './LinkCandidate.ts';
import type { ModelKey } from './ModelKey.ts';
import { modelKeyFor } from './modelKeyFor.ts';
import type { ScannerOptions } from './ScannerOptions.ts';
import type { ScanReport } from './ScanReport.ts';
import { StabilityGate } from './StabilityGate.ts';
import { walkLibrary } from './walkLibrary.ts';

function emptyReport(): ScanReport {
  return {
    gcodes: 0,
    modelFiles: 0,
    newSlices: 0,
    movedSlices: 0,
    missingSlices: 0,
    duplicateGcodes: 0,
    newModelFiles: 0,
    movedModelFiles: 0,
    missingModelFiles: 0,
    newModels: 0,
    renamedModels: 0,
    hashed: 0,
    pending: 0,
    linkChanges: 0,
    previews: 0,
    complete: true,
    durationMs: 0,
  };
}

/**
 * Indexes the library into the database: G-code files become slices, files in the model dirs become model files
 * grouped into models, and slices are linked to models. Identity is the content hash, so renames and moves keep
 * their rows; nothing is ever deleted, absent files are flagged missing instead.
 */
export class LibraryScanner {
  private readonly db: Database;
  private readonly stores: Stores;
  private readonly options: ScannerOptions;
  private readonly gate: StabilityGate;
  private readonly now: () => number;
  private readonly log: (message: string) => void;
  /** Paths holding a copy of a G-code already indexed at another path, by the size and mtime they were hashed at. */
  private readonly duplicates = new Map<string, { size: number; mtimeMs: number; sliceId: number }>();

  constructor(db: Database, stores: Stores, options: ScannerOptions) {
    this.db = db;
    this.stores = stores;
    this.options = options;
    this.gate = new StabilityGate(options.stableSeconds);
    this.now = options.now ?? Date.now;
    this.log = options.log ?? (() => {});
  }

  async scan(): Promise<ScanReport> {
    const started = this.now();
    const report = emptyReport();
    const { libraryDir, modelDirs, folderModelDirs } = this.options;
    const walk = await walkLibrary(libraryDir, modelDirs, folderModelDirs, this.log);
    report.complete = walk.complete && walk.gcodes.length + walk.modelFiles.length > 0;
    if (!report.complete) this.log('Escaneo incompleto: no se marcará nada como desaparecido');
    report.gcodes = walk.gcodes.length;
    report.modelFiles = walk.modelFiles.length;
    const now = new Date(started).toISOString();

    await this.scanGcodes(walk.gcodes, report.complete, report, now);
    await this.scanModelFiles(walk.modelFiles, report.complete, report, now);
    this.gate.retain(new Set([...walk.gcodes, ...walk.modelFiles].map((e) => e.path)));
    report.pending = this.gate.pending;
    report.linkChanges = this.relink();
    report.previews = await this.renderPreviews();
    report.durationMs = this.now() - started;
    return report;
  }

  private stable(entry: LibraryEntry): boolean {
    const stable = this.gate.isStable(entry.path, entry.size, entry.mtimeMs, this.now());
    if (stable) this.gate.forget(entry.path);
    return stable;
  }

  private async scanGcodes(entries: LibraryEntry[], complete: boolean, report: ScanReport, now: string): Promise<void> {
    const slices = this.stores.slices;
    const locations = slices.locations();
    const byPath = new Map<string, SliceLocation[]>();
    for (const l of locations) byPath.set(l.path, [...(byPath.get(l.path) ?? []), l]);
    const byHash = new Map(locations.map((l) => [l.hash, l]));
    const present = new Set(entries.map((e) => e.path));
    const seen = new Set<number>();

    for (const entry of entries) {
      const known = (byPath.get(entry.path) ?? []).find((l) => l.size === entry.size && l.mtime_ms === entry.mtimeMs);
      if (known) {
        seen.add(known.id);
        continue;
      }
      const duplicate = this.duplicates.get(entry.path);
      if (duplicate && duplicate.size === entry.size && duplicate.mtimeMs === entry.mtimeMs) {
        report.duplicateGcodes++;
        continue;
      }
      if (!this.stable(entry)) {
        for (const l of byPath.get(entry.path) ?? []) seen.add(l.id);
        continue;
      }

      let content: Buffer;
      try {
        content = await readFile(entry.absPath);
      } catch (err) {
        this.log(`No se pudo leer ${entry.path}: ${(err as Error).message}`);
        for (const l of byPath.get(entry.path) ?? []) seen.add(l.id);
        continue;
      }
      report.hashed++;
      const hash = createHash('sha256').update(content).digest('hex');
      const fileName = posix.basename(entry.path);
      const existing = byHash.get(hash);

      if (existing) {
        if (existing.path === entry.path) {
          slices.touch(existing.id, entry.size, entry.mtimeMs);
          seen.add(existing.id);
        } else if (seen.has(existing.id) || this.stillThere(existing, entries)) {
          this.duplicates.set(entry.path, { size: entry.size, mtimeMs: entry.mtimeMs, sliceId: existing.id });
          report.duplicateGcodes++;
        } else {
          const objects = slices.objects(existing.id);
          slices.relocate(existing.id, entry.path, fileName, entry.size, entry.mtimeMs, isCalibrationSlice(fileName, objects), now);
          existing.path = entry.path;
          existing.size = entry.size;
          existing.mtime_ms = entry.mtimeMs;
          seen.add(existing.id);
          report.movedSlices++;
        }
        continue;
      }

      const parsed = parseGcode(content.toString('utf8'), this.options.timeZone);
      const id = slices.insert({
        hash,
        path: entry.path,
        fileName,
        size: entry.size,
        mtimeMs: entry.mtimeMs,
        slicedAt: parsed.slicedAt ?? toLocalDateTime(entry.mtimeMs, this.options.timeZone),
        slicedAtSource: parsed.slicedAt ? 'header' : 'mtime',
        isCalibration: isCalibrationSlice(fileName, parsed.objects),
        parsed,
        now,
      });
      byHash.set(hash, { id, hash, path: entry.path, size: entry.size, mtime_ms: entry.mtimeMs, missing_since: null });
      seen.add(id);
      report.newSlices++;
    }

    for (const [path, duplicate] of this.duplicates) {
      if (!present.has(path)) this.duplicates.delete(path);
      else if (!seen.has(duplicate.sliceId)) {
        const fileName = posix.basename(path);
        slices.relocate(duplicate.sliceId, path, fileName, duplicate.size, duplicate.mtimeMs, isCalibrationSlice(fileName, slices.objects(duplicate.sliceId)), now);
        this.duplicates.delete(path);
        seen.add(duplicate.sliceId);
        report.movedSlices++;
      }
    }
    slices.markSeen([...seen], now);
    if (!complete) return;
    for (const l of locations) {
      if (!seen.has(l.id) && l.missing_since === null) {
        slices.markMissing(l.id, now);
        report.missingSlices++;
      }
    }
  }

  /**
   * Draws a thumbnail from the toolpaths of every present slice whose file has none, or has one that shows an open
   * part closed. Covers new slices and ones indexed before. Other embedded thumbnails stay, and so does one with
   * nothing to draw in its place. Returns how many were drawn.
   */
  private async renderPreviews(): Promise<number> {
    let drawn = 0;
    for (const job of this.stores.slices.needingPreview(PREVIEW_VERSION)) {
      const config = parseJson<Record<string, string>>(job.config, {});
      if (job.has_thumbnail && job.thumbnail_render === null && !isOpenPart(config)) {
        this.stores.slices.keepThumbnail(job.id, PREVIEW_VERSION);
        continue;
      }
      let text: string;
      try {
        text = await readFile(join(this.options.libraryDir, job.path), 'utf8');
      } catch (err) {
        this.log(`No se pudo leer ${job.path} para dibujar su vista previa: ${(err as Error).message}`);
        continue;
      }
      let thumbnail = null;
      try {
        thumbnail = renderGcodePreview(text, config, job.nozzle_diameter);
      } catch (err) {
        this.log(`No se pudo dibujar la vista previa de ${job.path}: ${(err as Error).message}`);
      }
      if (job.has_thumbnail && !thumbnail) this.stores.slices.keepThumbnail(job.id, PREVIEW_VERSION);
      else this.stores.slices.setRenderedThumbnail(job.id, thumbnail, PREVIEW_VERSION);
      if (thumbnail) drawn++;
      // Drawing is synchronous: let requests through between files.
      await new Promise((resolve) => setImmediate(resolve));
    }
    return drawn;
  }

  /** True when the file a slice points at is still in the library with the size and mtime it was indexed with. */
  private stillThere(location: SliceLocation, entries: LibraryEntry[]): boolean {
    return entries.some((e) => e.path === location.path && e.size === location.size && e.mtimeMs === location.mtime_ms);
  }

  private async scanModelFiles(entries: LibraryEntry[], complete: boolean, report: ScanReport, now: string): Promise<void> {
    const { modelDirs, folderModelDirs } = this.options;
    const files = this.stores.modelFiles;
    const rows = files.all();
    const byPath = new Map(rows.map((r) => [r.path, r]));
    const present = new Set(entries.map((e) => e.path));
    const presentKeys = new Set(entries.map((e) => modelKeyFor(e.path, modelDirs, folderModelDirs)!.folder));
    const seen = new Set<number>();
    const fresh: { entry: LibraryEntry; key: ModelKey; hash: string }[] = [];

    for (const entry of entries) {
      const key = modelKeyFor(entry.path, modelDirs, folderModelDirs)!;
      const row = byPath.get(entry.path);
      if (row && row.size === entry.size && row.mtime_ms === entry.mtimeMs) {
        seen.add(row.id);
        if (row.model_id === null) files.setModel(row.id, this.modelFor(key, report));
        continue;
      }
      if (!this.stable(entry)) {
        if (row) seen.add(row.id);
        continue;
      }
      let hash: string;
      try {
        hash = await hashFile(entry.absPath);
      } catch (err) {
        this.log(`No se pudo leer ${entry.path}: ${(err as Error).message}`);
        if (row) seen.add(row.id);
        continue;
      }
      report.hashed++;
      if (row) {
        files.updateContent(row.id, hash, entry.size, entry.mtimeMs);
        seen.add(row.id);
        continue;
      }
      fresh.push({ entry, key, hash });
    }

    const movable = rows.filter((r) => !present.has(r.path));
    const unmatched: typeof fresh = [];
    for (const item of fresh) {
      const index = movable.findIndex((r) => r.hash === item.hash);
      if (index === -1) {
        unmatched.push(item);
        continue;
      }
      const [row] = movable.splice(index, 1) as [ModelFileRow];
      files.relocate(row.id, item.entry.path, item.entry.ext, item.entry.size, item.entry.mtimeMs, now);
      this.moveModel(row, item.key, presentKeys, report);
      seen.add(row.id);
      report.movedModelFiles++;
    }
    for (const item of unmatched) {
      const id = files.insert(this.modelFor(item.key, report), item.entry.path, item.hash, item.entry.size, item.entry.mtimeMs, item.entry.ext, now);
      seen.add(id);
      report.newModelFiles++;
    }

    files.markSeen([...seen], now);
    if (!complete) return;
    for (const r of rows) {
      if (!seen.has(r.id) && r.missing_since === null) {
        files.markMissing(r.id, now);
        report.missingModelFiles++;
      }
    }
  }

  private modelFor(key: ModelKey, report: ScanReport): number {
    const existing = this.stores.models.byFolder(key.folder);
    if (existing) return existing.id;
    report.newModels++;
    return this.stores.models.create(key.folder, key.name);
  }

  /** Reassigns a moved file, renaming its model when the model's folder or file is gone from the library. */
  private moveModel(row: ModelFileRow, key: ModelKey, presentKeys: Set<string>, report: ScanReport): void {
    const models = this.stores.models;
    const current = row.model_id === null ? null : models.row(row.model_id);
    if (current?.folder === key.folder) return;
    const target = models.byFolder(key.folder);
    if (target) {
      this.stores.modelFiles.setModel(row.id, target.id);
      return;
    }
    if (current && current.folder !== null && !presentKeys.has(current.folder)) {
      const oldName = current.folder === row.path ? fileStem(row.path) : posix.basename(current.folder);
      models.relocate(current.id, key.folder, current.name === oldName ? key.name : null);
      report.renamedModels++;
      return;
    }
    this.stores.modelFiles.setModel(row.id, this.modelFor(key, report));
  }

  /** Recomputes the automatic link of every slice not linked by hand. Returns how many links changed. */
  relink(): number {
    const folderDirs = this.options.folderModelDirs;
    const stems = new Map<number, string[]>();
    const filePaths = new Set<string>();
    for (const file of this.stores.modelFiles.all()) {
      filePaths.add(file.path);
      if (file.model_id === null) continue;
      stems.set(file.model_id, [...(stems.get(file.model_id) ?? []), fileStem(file.path)]);
    }
    const candidates: LinkCandidate[] = this.stores.models.all().map((m) => ({
      modelId: m.id,
      name: m.name,
      fileStems: stems.get(m.id) ?? [],
      preferred: m.folder !== null && !filePaths.has(m.folder) && folderDirs.some((d) => m.folder!.startsWith(`${d}/`)),
    }));

    let changes = 0;
    this.db.transaction(() => {
      for (const slice of this.stores.slices.linkStates()) {
        if (slice.model_link === 'manual') continue;
        const link = findAutoLink({ path: slice.path, objects: parseJson<string[]>(slice.objects, []) }, candidates);
        const modelId = link?.modelId ?? null;
        const reason = link?.reason ?? null;
        if (slice.model_id === modelId && slice.model_link_reason === reason) continue;
        this.stores.slices.setAutoLink(slice.id, modelId, reason);
        changes++;
      }
    });
    return changes;
  }
}
