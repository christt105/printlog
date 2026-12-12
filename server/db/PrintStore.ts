import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import type { CalibrationEntry } from '../../shared/types/CalibrationEntry.ts';
import type { DefectId } from '../../shared/types/DefectId.ts';
import type { InventoryPrintUsage } from '../../shared/types/InventoryPrintUsage.ts';
import type { PrintCalibration } from '../../shared/types/PrintCalibration.ts';
import type { PrintDetail } from '../../shared/types/PrintDetail.ts';
import type { PrintInput } from '../../shared/types/PrintInput.ts';
import type { PrintPhoto } from '../../shared/types/PrintPhoto.ts';
import type { PrintSummary } from '../../shared/types/PrintSummary.ts';
import type { InventoryUsageRow } from './InventoryUsageRow.ts';
import type { ModelStore } from './ModelStore.ts';
import { NOW_SQL } from './NowSql.ts';
import { parseJson } from './parseJson.ts';
import { placeholders } from './placeholders.ts';
import type { PrintPhotoRow } from './PrintPhotoRow.ts';
import type { PrintSummaryRow } from './PrintSummaryRow.ts';
import type { SeriesStore } from './SeriesStore.ts';
import type { SliceStore } from './SliceStore.ts';
import type { SpoolStore } from './SpoolStore.ts';

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 4;
const CODE_ATTEMPTS = 100;

const COLUMNS = `p.*, COALESCE(p.model_id, s.model_id) AS effective_model_id,
  (SELECT COUNT(*) FROM print_photos ph WHERE ph.print_id = p.id) AS photo_count,
  (SELECT ph.asset_id FROM print_photos ph WHERE ph.print_id = p.id ORDER BY ph.position LIMIT 1) AS cover_asset_id`;

/** Reads and writes the `prints` table, hydrating summaries with their slice, model and series. */
export class PrintStore {
  private readonly db: DatabaseSync;
  private readonly slices: SliceStore;
  private readonly models: ModelStore;
  private readonly series: SeriesStore;
  private readonly spools: SpoolStore;

  constructor(db: DatabaseSync, slices: SliceStore, models: ModelStore, series: SeriesStore, spools: SpoolStore) {
    this.db = db;
    this.slices = slices;
    this.models = models;
    this.series = series;
    this.spools = spools;
  }

  private rows(where: string, params: SQLInputValue[], order: string): PrintSummaryRow[] {
    return this.db
      .prepare(`SELECT ${COLUMNS} FROM prints p LEFT JOIN slices s ON s.id = p.slice_id WHERE ${where} ORDER BY ${order}`)
      .all(...params) as unknown as PrintSummaryRow[];
  }

  private hydrate(rows: PrintSummaryRow[]): PrintSummary[] {
    const slices = this.slices.summaries(rows.flatMap((r) => (r.slice_id === null ? [] : [r.slice_id])));
    const models = this.models.refs(rows.flatMap((r) => (r.effective_model_id === null ? [] : [r.effective_model_id])));
    const series = this.series.refs(rows.flatMap((r) => (r.series_id === null ? [] : [r.series_id])));
    return rows.map((r) => ({
      id: r.id,
      startedAt: r.started_at,
      result: r.result,
      defects: parseJson<DefectId[]>(r.defects, []),
      rating: r.rating,
      gramsUsed: r.grams_used,
      notes: r.notes,
      code: r.code,
      sliceId: r.slice_id,
      spoolId: r.spool_id,
      coverAssetId: r.cover_asset_id,
      photoCount: r.photo_count,
      slice: r.slice_id === null ? null : (slices.get(r.slice_id) ?? null),
      model: r.effective_model_id === null ? null : (models.get(r.effective_model_id) ?? null),
      series: r.series_id === null ? null : (series.get(r.series_id) ?? null),
    }));
  }

  summaries(ids: number[]): Map<number, PrintSummary> {
    const unique = [...new Set(ids)];
    if (!unique.length) return new Map();
    return new Map(this.hydrate(this.rows(`p.id IN (${placeholders(unique.length)})`, unique, 'p.id')).map((p) => [p.id, p]));
  }

  listBySlice(sliceId: number): PrintSummary[] {
    return this.hydrate(this.rows('p.slice_id = ?', [sliceId], 'p.started_at DESC, p.id DESC'));
  }

  listByModel(modelId: number): PrintSummary[] {
    return this.hydrate(this.rows('COALESCE(p.model_id, s.model_id) = ?', [modelId], 'p.started_at DESC, p.id DESC'));
  }

  /** Prints of a series, oldest first, so iterations read in order. */
  listBySeries(seriesId: number): PrintSummary[] {
    return this.hydrate(this.rows('p.series_id = ?', [seriesId], 'p.started_at, p.id'));
  }

  /** Prints that used a spool, newest first. */
  listBySpool(spoolId: number): PrintSummary[] {
    return this.hydrate(this.rows('p.spool_id = ?', [spoolId], 'p.started_at DESC, p.id DESC'));
  }

  exists(id: number): boolean {
    return this.db.prepare('SELECT 1 FROM prints WHERE id = ?').get(id) !== undefined;
  }

  /** Every print with the grams it used (its own figure or its slice estimate), for the filament math. */
  inventoryUsages(): InventoryPrintUsage[] {
    const rows = this.db
      .prepare(
        `SELECT p.id, p.spool_id, p.started_at, p.result, p.grams_used, s.total_grams AS estimated_grams,
           m.id AS model_id, m.name AS model_name, r.id AS series_id, r.name AS series_name
         FROM prints p
         LEFT JOIN slices s ON s.id = p.slice_id
         LEFT JOIN models m ON m.id = COALESCE(p.model_id, s.model_id)
         LEFT JOIN series r ON r.id = p.series_id
         ORDER BY p.started_at, p.id`,
      )
      .all() as unknown as InventoryUsageRow[];
    return rows.map((r) => ({
      printId: r.id,
      spoolId: r.spool_id,
      startedAt: r.started_at,
      result: r.result,
      gramsUsed: r.grams_used,
      estimatedGrams: r.estimated_grams,
      modelId: r.model_id,
      modelName: r.model_name,
      seriesId: r.series_id,
      seriesName: r.series_name,
    }));
  }

  /** Prints that tested a printer setting, newest first. */
  calibrations(): CalibrationEntry[] {
    const rows = this.rows('p.calibration IS NOT NULL', [], 'p.started_at DESC, p.id DESC');
    const summaries = this.hydrate(rows);
    return rows.flatMap((row, i) => {
      const calibration = parseJson<PrintCalibration | null>(row.calibration, null);
      return calibration ? [{ print: summaries[i]!, calibration }] : [];
    });
  }

  private newCode(): string {
    const taken = this.db.prepare('SELECT 1 FROM prints WHERE code = ?');
    for (let attempt = 0; attempt < CODE_ATTEMPTS; attempt++) {
      let code = '';
      for (let i = 0; i < CODE_LENGTH; i++) code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
      if (taken.get(code) === undefined) return code;
    }
    throw new Error('Could not generate a unique print code');
  }

  private values(input: PrintInput) {
    return [
      input.sliceId,
      input.sliceId === null ? input.modelId : null,
      input.seriesId,
      input.spoolId,
      input.startedAt,
      input.result,
      JSON.stringify(input.defects),
      input.rating,
      input.gramsUsed,
      input.notes,
      input.conclusion,
      input.calibration === null ? null : JSON.stringify(input.calibration),
    ] as const;
  }

  create(input: PrintInput): number {
    const result = this.db
      .prepare(
        `INSERT INTO prints (slice_id, model_id, series_id, spool_id, started_at, result, defects, rating, grams_used, notes, conclusion,
           calibration, code) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(...this.values(input), this.newCode());
    return Number(result.lastInsertRowid);
  }

  update(id: number, input: PrintInput): boolean {
    const result = this.db
      .prepare(
        `UPDATE prints SET slice_id = ?, model_id = ?, series_id = ?, spool_id = ?, started_at = ?, result = ?, defects = ?, rating = ?,
           grams_used = ?, notes = ?, conclusion = ?, calibration = ?, updated_at = ${NOW_SQL} WHERE id = ?`,
      )
      .run(...this.values(input), id);
    return Number(result.changes) > 0;
  }

  delete(id: number): boolean {
    return Number(this.db.prepare('DELETE FROM prints WHERE id = ?').run(id).changes) > 0;
  }

  photos(id: number): PrintPhoto[] {
    const rows = this.db
      .prepare('SELECT asset_id, taken_at, position FROM print_photos WHERE print_id = ? ORDER BY position')
      .all(id) as unknown as PrintPhotoRow[];
    return rows.map((p) => ({ assetId: p.asset_id, takenAt: p.taken_at, position: p.position }));
  }

  /** Every Immich asset id linked to any print. */
  linkedAssetIds(): Set<string> {
    const rows = this.db.prepare('SELECT DISTINCT asset_id FROM print_photos').all() as unknown as { asset_id: string }[];
    return new Set(rows.map((r) => r.asset_id));
  }

  /** Replaces the print's photos with `photos`, keeping their order. */
  setPhotos(id: number, photos: { assetId: string; takenAt: string | null }[]): void {
    this.db.exec('BEGIN');
    try {
      this.db.prepare('DELETE FROM print_photos WHERE print_id = ?').run(id);
      const insert = this.db.prepare('INSERT INTO print_photos (print_id, asset_id, taken_at, position) VALUES (?, ?, ?, ?)');
      photos.forEach((photo, position) => insert.run(id, photo.assetId, photo.takenAt, position));
      this.db.prepare(`UPDATE prints SET updated_at = ${NOW_SQL} WHERE id = ?`).run(id);
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  detail(id: number): PrintDetail | null {
    const row = this.rows('p.id = ?', [id], 'p.id')[0];
    if (!row) return null;
    return {
      ...this.hydrate([row])[0]!,
      conclusion: row.conclusion,
      calibration: parseJson<PrintCalibration | null>(row.calibration, null),
      photos: this.photos(id),
      spool: row.spool_id === null ? null : (this.spools.refs([row.spool_id]).get(row.spool_id) ?? null),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
