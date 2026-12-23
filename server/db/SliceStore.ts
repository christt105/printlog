import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import type { ModelLink } from '../../shared/types/ModelLink.ts';
import type { SliceDetail } from '../../shared/types/SliceDetail.ts';
import type { SliceFilament } from '../../shared/types/SliceFilament.ts';
import type { SliceSummary } from '../../shared/types/SliceSummary.ts';
import type { GcodeThumbnail } from '../gcode/GcodeThumbnail.ts';
import type { SliceTime } from '../photos/SliceTime.ts';
import type { NewSlice } from './NewSlice.ts';
import { archivedSql } from './archivedSql.ts';
import { parseJson } from './parseJson.ts';
import { placeholders } from './placeholders.ts';
import type { ReminderCandidate } from './ReminderCandidate.ts';
import type { SliceLinkState } from './SliceLinkState.ts';
import type { SliceLocation } from './SliceLocation.ts';
import type { SlicePreviewJob } from './SlicePreviewJob.ts';
import type { SliceRow } from './SliceRow.ts';
import { thumbnailVersion } from './thumbnailVersion.ts';

function columns(archiveDirs: string[]): string {
  return `s.id, s.hash, s.path, s.file_name, s.size, s.mtime_ms, s.sliced_at, s.sliced_at_source, s.slicer, s.slicer_version,
  s.objects, s.estimated_seconds, s.layer_count, s.layer_height, s.first_layer_height, s.nozzle_temp, s.bed_temp, s.nozzle_diameter,
  s.filaments, s.total_grams, s.total_length_mm, s.total_cost, s.printer_profile, s.process_profile,
  s.thumbnail IS NOT NULL AS has_thumbnail, s.thumbnail_width, s.thumbnail_height, s.thumbnail_render, s.config, s.model_id, s.model_link,
  s.model_link_reason, s.is_calibration, s.missing_since, s.first_seen, s.last_seen, s.reminded_at, s.discarded_at,
  ${archivedSql('s', archiveDirs)} AS archived,
  (SELECT COUNT(*) FROM prints p WHERE p.slice_id = s.id) AS print_count`;
}

export function toSliceSummary(row: SliceRow): SliceSummary {
  const filaments = parseJson<SliceFilament[]>(row.filaments, []);
  return {
    id: row.id,
    fileName: row.file_name,
    path: row.path,
    slicedAt: row.sliced_at,
    slicer: row.slicer,
    objects: parseJson<string[]>(row.objects, []),
    estimatedSeconds: row.estimated_seconds,
    layerHeight: row.layer_height,
    nozzleTemp: row.nozzle_temp,
    bedTemp: row.bed_temp,
    totalGrams: row.total_grams,
    filamentTypes: [...new Set(filaments.map((f) => f.type).filter((t): t is string => t !== null))],
    hasThumbnail: row.has_thumbnail === 1,
    thumbnailVersion: row.has_thumbnail === 1 ? thumbnailVersion(row.hash, row.thumbnail_render) : null,
    isCalibration: row.is_calibration === 1,
    missing: row.missing_since !== null,
    modelId: row.model_id,
    modelLink: row.model_link,
    printCount: row.print_count,
    discarded: row.discarded_at !== null,
    archived: row.archived === 1,
  };
}

/** Reads and writes the `slices` table. */
export class SliceStore {
  private readonly db: DatabaseSync;
  private readonly archiveDirs: string[];
  private readonly columns: string;

  constructor(db: DatabaseSync, archiveDirs: string[] = []) {
    this.db = db;
    this.archiveDirs = archiveDirs;
    this.columns = columns(archiveDirs);
  }

  private rows(where: string, params: SQLInputValue[], order = 's.sliced_at DESC, s.id DESC'): SliceRow[] {
    return this.db.prepare(`SELECT ${this.columns} FROM slices s WHERE ${where} ORDER BY ${order}`).all(...params) as unknown as SliceRow[];
  }

  row(id: number): SliceRow | null {
    return this.rows('s.id = ?', [id])[0] ?? null;
  }

  /** Slices with exactly this file name, newest first. */
  byFileName(fileName: string): SliceRow[] {
    return this.rows('s.file_name = ?', [fileName]);
  }

  /** The most recent slice of a model sliced at or before `before` (naive local), or null. */
  latestForModelBefore(modelId: number, before: string): SliceRow | null {
    return this.rows('s.model_id = ? AND s.sliced_at <= ?', [modelId, before])[0] ?? null;
  }

  /** Number of slices in the database. */
  count(): number {
    return Number((this.db.prepare('SELECT COUNT(*) AS n FROM slices').get() as { n: number }).n);
  }

  /** Id and slice time of every slice present in the library, for matching photos to slices. */
  times(): SliceTime[] {
    const rows = this.db
      .prepare('SELECT id, sliced_at FROM slices WHERE missing_since IS NULL')
      .all() as unknown as { id: number; sliced_at: string | null }[];
    return rows.map((r) => ({ id: r.id, slicedAt: r.sliced_at }));
  }

  /** Slices first seen in `[newerThan, olderThan]` (UTC ISO) that were never printed, discarded, archived or reminded about, calibration excluded. */
  reminderCandidates(newerThan: string, olderThan: string): ReminderCandidate[] {
    return this.db
      .prepare(
        `SELECT s.id, s.file_name FROM slices s
         WHERE s.reminded_at IS NULL AND s.discarded_at IS NULL AND NOT ${archivedSql('s', this.archiveDirs)} AND s.is_calibration = 0 AND s.missing_since IS NULL
           AND s.first_seen > ? AND s.first_seen <= ?
           AND NOT EXISTS (SELECT 1 FROM prints p WHERE p.slice_id = s.id)
         ORDER BY s.first_seen, s.id`,
      )
      .all(newerThan, olderThan) as unknown as ReminderCandidate[];
  }

  /** Marks a slice as discarded now, or brings it back with `false`. */
  setDiscarded(id: number, discarded: boolean, now: string): void {
    this.db.prepare('UPDATE slices SET discarded_at = ? WHERE id = ?').run(discarded ? now : null, id);
  }

  markReminded(id: number, now: string): void {
    this.db.prepare('UPDATE slices SET reminded_at = ? WHERE id = ?').run(now, id);
  }

  /** Marks every slice not yet reminded as reminded, so slices that predate the reminders are never announced. */
  /** Marks every slice not reminded yet as reminded and returns how many slices exist in total. */
  markAllReminded(now: string): number {
    this.db.prepare('UPDATE slices SET reminded_at = ? WHERE reminded_at IS NULL').run(now);
    return Number((this.db.prepare('SELECT COUNT(*) AS n FROM slices').get() as { n: number }).n);
  }

  /** Summaries keyed by id, for hydrating prints and timeline items. */
  summaries(ids: number[]): Map<number, SliceSummary> {
    const unique = [...new Set(ids)];
    if (!unique.length) return new Map();
    return new Map(this.rows(`s.id IN (${placeholders(unique.length)})`, unique).map((r) => [r.id, toSliceSummary(r)]));
  }

  listByModel(modelId: number): SliceSummary[] {
    return this.rows('s.model_id = ?', [modelId]).map(toSliceSummary);
  }

  detail(id: number): Omit<SliceDetail, 'model' | 'prints'> | null {
    const row = this.row(id);
    if (!row) return null;
    return {
      id: row.id,
      hash: row.hash,
      path: row.path,
      fileName: row.file_name,
      size: row.size,
      mtimeMs: row.mtime_ms,
      slicedAt: row.sliced_at,
      slicedAtSource: row.sliced_at_source,
      slicer: row.slicer,
      slicerVersion: row.slicer_version,
      objects: parseJson<string[]>(row.objects, []),
      estimatedSeconds: row.estimated_seconds,
      layerCount: row.layer_count,
      layerHeight: row.layer_height,
      firstLayerHeight: row.first_layer_height,
      nozzleTemp: row.nozzle_temp,
      bedTemp: row.bed_temp,
      nozzleDiameter: row.nozzle_diameter,
      filaments: parseJson<SliceFilament[]>(row.filaments, []),
      totalGrams: row.total_grams,
      totalLengthMm: row.total_length_mm,
      totalCost: row.total_cost,
      printerProfile: row.printer_profile,
      processProfile: row.process_profile,
      hasThumbnail: row.has_thumbnail === 1,
      thumbnailVersion: row.has_thumbnail === 1 ? thumbnailVersion(row.hash, row.thumbnail_render) : null,
      thumbnailWidth: row.thumbnail_width,
      thumbnailHeight: row.thumbnail_height,
      thumbnailGenerated: row.has_thumbnail === 1 && row.thumbnail_render !== null,
      config: parseJson<Record<string, string>>(row.config, {}),
      modelId: row.model_id,
      modelLink: row.model_link,
      modelLinkReason: row.model_link_reason,
      isCalibration: row.is_calibration === 1,
      missingSince: row.missing_since,
      firstSeen: row.first_seen,
      lastSeen: row.last_seen,
      remindedAt: row.reminded_at,
      discarded: row.discarded_at !== null,
      archived: row.archived === 1,
    };
  }

  config(id: number): Record<string, string> | null {
    const row = this.db.prepare('SELECT config FROM slices WHERE id = ?').get(id) as { config: string } | undefined;
    return row ? parseJson<Record<string, string>>(row.config, {}) : null;
  }

  /** The thumbnail bytes and the version that identifies them. */
  thumbnail(id: number): { png: Uint8Array; version: string } | null {
    const row = this.db.prepare('SELECT thumbnail, hash, thumbnail_render FROM slices WHERE id = ?').get(id) as
      | { thumbnail: Uint8Array | null; hash: string; thumbnail_render: number | null }
      | undefined;
    return row?.thumbnail ? { png: row.thumbnail, version: thumbnailVersion(row.hash, row.thumbnail_render) } : null;
  }

  /** Present slices this version of the preview renderer has not looked at yet, with or without an embedded thumbnail. */
  needingPreview(version: number): SlicePreviewJob[] {
    return this.db
      .prepare(
        `SELECT id, path, config, nozzle_diameter, thumbnail IS NOT NULL AS has_thumbnail, thumbnail_render FROM slices
         WHERE missing_since IS NULL AND (preview_checked IS NULL OR preview_checked < ?)
         ORDER BY id`,
      )
      .all(version) as unknown as SlicePreviewJob[];
  }

  /** Records that the current thumbnail stays, so the slice is not looked at again until the renderer changes. */
  keepThumbnail(id: number, version: number): void {
    this.db.prepare('UPDATE slices SET preview_checked = ? WHERE id = ?').run(version, id);
  }

  /** Stores a thumbnail drawn from the toolpaths, or null when there was nothing to draw. */
  setRenderedThumbnail(id: number, thumbnail: GcodeThumbnail | null, version: number): void {
    this.db
      .prepare(
        `UPDATE slices SET embedded_replaced = embedded_replaced OR (thumbnail IS NOT NULL AND thumbnail_render IS NULL),
           thumbnail = ?, thumbnail_width = ?, thumbnail_height = ?, thumbnail_render = ?, preview_checked = ?
         WHERE id = ?`,
      )
      .run(thumbnail?.png ?? null, thumbnail?.width ?? null, thumbnail?.height ?? null, version, version, id);
  }

  objects(id: number): string[] {
    const row = this.db.prepare('SELECT objects FROM slices WHERE id = ?').get(id) as { objects: string } | undefined;
    return parseJson<string[]>(row?.objects ?? null, []);
  }

  locations(): SliceLocation[] {
    return this.db.prepare('SELECT id, hash, path, size, mtime_ms, missing_since FROM slices').all() as unknown as SliceLocation[];
  }

  linkStates(): SliceLinkState[] {
    return this.db
      .prepare('SELECT id, path, file_name, objects, model_id, model_link, model_link_reason FROM slices')
      .all() as unknown as SliceLinkState[];
  }

  insert(slice: NewSlice): number {
    const p = slice.parsed;
    const result = this.db
      .prepare(
        `INSERT INTO slices (hash, path, file_name, size, mtime_ms, sliced_at, sliced_at_source, slicer, slicer_version, objects,
          estimated_seconds, layer_count, layer_height, first_layer_height, nozzle_temp, bed_temp, nozzle_diameter, filaments,
          total_grams, total_length_mm, total_cost, printer_profile, process_profile, thumbnail, thumbnail_width, thumbnail_height,
          config, is_calibration, first_seen, last_seen)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        slice.hash,
        slice.path,
        slice.fileName,
        slice.size,
        slice.mtimeMs,
        slice.slicedAt,
        slice.slicedAtSource,
        p.slicer,
        p.slicerVersion,
        JSON.stringify(p.objects),
        p.estimatedSeconds,
        p.layerCount,
        p.layerHeight,
        p.firstLayerHeight,
        p.nozzleTemp,
        p.bedTemp,
        p.nozzleDiameter,
        JSON.stringify(p.filaments),
        p.totalGrams,
        p.totalLengthMm,
        p.totalCost,
        p.printerProfile,
        p.processProfile,
        p.thumbnail?.png ?? null,
        p.thumbnail?.width ?? null,
        p.thumbnail?.height ?? null,
        JSON.stringify(p.config),
        slice.isCalibration ? 1 : 0,
        slice.now,
        slice.now,
      );
    return Number(result.lastInsertRowid);
  }

  /** Points a known slice at the path it now lives at (a rename or move) and marks it present. */
  relocate(id: number, path: string, fileName: string, size: number, mtimeMs: number, isCalibration: boolean, now: string): void {
    this.db
      .prepare(
        `UPDATE slices SET path = ?, file_name = ?, size = ?, mtime_ms = ?, is_calibration = ?, missing_since = NULL, last_seen = ?
         WHERE id = ?`,
      )
      .run(path, fileName, size, mtimeMs, isCalibration ? 1 : 0, now, id);
  }

  /** Records a new size and modification time for a file whose content did not change. */
  touch(id: number, size: number, mtimeMs: number): void {
    this.db.prepare('UPDATE slices SET size = ?, mtime_ms = ? WHERE id = ?').run(size, mtimeMs, id);
  }

  markSeen(ids: number[], now: string): void {
    for (let i = 0; i < ids.length; i += 500) {
      const chunk = ids.slice(i, i + 500);
      this.db
        .prepare(`UPDATE slices SET last_seen = ?, missing_since = NULL WHERE id IN (${placeholders(chunk.length)})`)
        .run(now, ...chunk);
    }
  }

  markMissing(id: number, now: string): void {
    this.db.prepare('UPDATE slices SET missing_since = ? WHERE id = ? AND missing_since IS NULL').run(now, id);
  }

  /** Stores the scanner's link. Never touches a slice linked by hand. */
  setAutoLink(id: number, modelId: number | null, reason: string | null): void {
    const link: ModelLink = modelId === null ? 'none' : 'auto';
    this.db
      .prepare(`UPDATE slices SET model_id = ?, model_link = ?, model_link_reason = ? WHERE id = ? AND model_link != 'manual'`)
      .run(modelId, link, reason, id);
  }

  setManualLink(id: number, modelId: number): void {
    this.db.prepare(`UPDATE slices SET model_id = ?, model_link = 'manual', model_link_reason = NULL WHERE id = ?`).run(modelId, id);
  }

  clearManualLink(id: number): void {
    this.db.prepare(`UPDATE slices SET model_id = NULL, model_link = 'none', model_link_reason = NULL WHERE id = ?`).run(id);
  }
}
