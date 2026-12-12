import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import type { DefectId } from '../../shared/types/DefectId.ts';
import type { PrintCalibration } from '../../shared/types/PrintCalibration.ts';
import type { PrintDetail } from '../../shared/types/PrintDetail.ts';
import type { PrintPhoto } from '../../shared/types/PrintPhoto.ts';
import type { PrintSummary } from '../../shared/types/PrintSummary.ts';
import type { ModelStore } from './ModelStore.ts';
import { parseJson } from './parseJson.ts';
import { placeholders } from './placeholders.ts';
import type { PrintSummaryRow } from './PrintSummaryRow.ts';
import type { SeriesStore } from './SeriesStore.ts';
import type { SliceStore } from './SliceStore.ts';

const COLUMNS = `p.*, COALESCE(p.model_id, s.model_id) AS effective_model_id,
  (SELECT COUNT(*) FROM print_photos ph WHERE ph.print_id = p.id) AS photo_count,
  (SELECT ph.asset_id FROM print_photos ph WHERE ph.print_id = p.id ORDER BY ph.position LIMIT 1) AS cover_asset_id`;

/** Reads and writes the `prints` table, hydrating summaries with their slice, model and series. */
export class PrintStore {
  private readonly db: DatabaseSync;
  private readonly slices: SliceStore;
  private readonly models: ModelStore;
  private readonly series: SeriesStore;

  constructor(db: DatabaseSync, slices: SliceStore, models: ModelStore, series: SeriesStore) {
    this.db = db;
    this.slices = slices;
    this.models = models;
    this.series = series;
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

  detail(id: number): PrintDetail | null {
    const row = this.rows('p.id = ?', [id], 'p.id')[0];
    if (!row) return null;
    const photos = this.db
      .prepare('SELECT asset_id, taken_at, position FROM print_photos WHERE print_id = ? ORDER BY position')
      .all(id) as unknown as { asset_id: string; taken_at: string | null; position: number }[];
    return {
      ...this.hydrate([row])[0]!,
      conclusion: row.conclusion,
      calibration: parseJson<PrintCalibration | null>(row.calibration, null),
      photos: photos.map((p): PrintPhoto => ({ assetId: p.asset_id, takenAt: p.taken_at, position: p.position })),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
