import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import { VIEWABLE_EXTENSIONS } from '../../shared/modelFormats.ts';
import type { ModelRef } from '../../shared/types/ModelRef.ts';
import type { ModelSummary } from '../../shared/types/ModelSummary.ts';
import type { ModelInput } from '../../shared/types/ModelInput.ts';
import { archivedSql } from './archivedSql.ts';
import { escapeLike } from './escapeLike.ts';
import { NOW_SQL } from './NowSql.ts';
import type { ModelRow } from './ModelRow.ts';
import type { ModelSummaryRow } from './ModelSummaryRow.ts';
import { parseJson } from './parseJson.ts';
import { placeholders } from './placeholders.ts';
import { thumbnailVersion } from './thumbnailVersion.ts';

const VIEWABLE = [...VIEWABLE_EXTENSIONS].map((e) => `'${e}'`).join(', ');

function summaryColumns(archiveDirs: string[]): string {
  return `m.*,
  (SELECT COUNT(*) FROM model_files f WHERE f.model_id = m.id) AS file_count,
  (SELECT COUNT(*) FROM model_files f WHERE f.model_id = m.id AND f.missing_since IS NULL) AS present_file_count,
  (SELECT COUNT(*) FROM model_files f WHERE f.model_id = m.id AND f.ext IN (${VIEWABLE})) AS viewable_file_count,
  (SELECT COUNT(*) FROM slices s WHERE s.model_id = m.id) AS slice_count,
  (SELECT COUNT(*) FROM prints p LEFT JOIN slices s ON s.id = p.slice_id WHERE COALESCE(p.model_id, s.model_id) = m.id) AS print_count,
  (SELECT MAX(p.started_at) FROM prints p LEFT JOIN slices s ON s.id = p.slice_id WHERE COALESCE(p.model_id, s.model_id) = m.id) AS last_printed_at,
  (SELECT COUNT(*) FROM slices s WHERE s.model_id = m.id AND s.discarded_at IS NULL AND NOT ${archivedSql('s', archiveDirs)}) AS active_slice_count,
  (SELECT MAX(s.sliced_at) FROM slices s WHERE s.model_id = m.id AND s.discarded_at IS NULL AND NOT ${archivedSql('s', archiveDirs)}) AS last_active_slice_at,
  t.id AS thumbnail_slice_id, t.hash AS thumbnail_hash, t.thumbnail_render`;
}

/** The slice whose thumbnail is the picture of the model: embedded ones first, then the most recent. */
const THUMBNAIL_SLICE = `SELECT s.id FROM slices s WHERE s.model_id = m.id AND s.thumbnail IS NOT NULL
  ORDER BY s.thumbnail_render IS NOT NULL AND NOT s.embedded_replaced, s.sliced_at DESC, s.id DESC LIMIT 1`;

/** Reads and writes the `models` table. */
export class ModelStore {
  private readonly db: DatabaseSync;
  private readonly summaryColumns: string;

  constructor(db: DatabaseSync, archiveDirs: string[] = []) {
    this.db = db;
    this.summaryColumns = summaryColumns(archiveDirs);
  }

  row(id: number): ModelRow | null {
    return (this.db.prepare('SELECT * FROM models WHERE id = ?').get(id) as unknown as ModelRow | undefined) ?? null;
  }

  byFolder(folder: string): ModelRow | null {
    return (this.db.prepare('SELECT * FROM models WHERE folder = ?').get(folder) as unknown as ModelRow | undefined) ?? null;
  }

  all(): ModelRow[] {
    return this.db.prepare('SELECT * FROM models ORDER BY id').all() as unknown as ModelRow[];
  }

  create(folder: string | null, name: string): number {
    return Number(this.db.prepare('INSERT INTO models (folder, name) VALUES (?, ?)').run(folder, name).lastInsertRowid);
  }

  /** Creates a model without a library folder. */
  createManual(input: ModelInput & { name: string }): number {
    const id = this.create(null, input.name);
    this.update(id, input);
    return id;
  }

  /** Updates the editable fields; the name changes only when `input.name` is given. */
  update(id: number, input: ModelInput): boolean {
    const result = this.db
      .prepare(
        `UPDATE models SET name = ?, notes = ?, source_url = ?, author = ?, license = ?, tags = ?, status = ?, updated_at = ${NOW_SQL}
         WHERE id = ?`,
      )
      .run(
        input.name !== undefined ? input.name : (this.row(id)?.name ?? ''),
        input.notes,
        input.sourceUrl,
        input.author,
        input.license,
        JSON.stringify(input.tags),
        input.status,
        id,
      );
    return Number(result.changes) > 0;
  }

  /** Moves a model to a new folder, renaming it only when `name` is given. */
  relocate(id: number, folder: string, name: string | null): void {
    this.db
      .prepare(
        `UPDATE models SET folder = ?, name = COALESCE(?, name), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?`,
      )
      .run(folder, name, id);
  }

  /** Archives the model now, or brings it back with `false`. */
  setArchived(id: number, archived: boolean, now: string): void {
    this.db.prepare('UPDATE models SET archived_at = ? WHERE id = ?').run(archived ? now : null, id);
  }

  private summaryRows(where: string, params: SQLInputValue[]): ModelSummaryRow[] {
    return this.db
      .prepare(`SELECT ${this.summaryColumns} FROM models m LEFT JOIN slices t ON t.id = (${THUMBNAIL_SLICE}) WHERE ${where} ORDER BY m.name COLLATE NOCASE, m.id`)
      .all(...params) as unknown as ModelSummaryRow[];
  }

  private toSummary(row: ModelSummaryRow): ModelSummary {
    return {
      id: row.id,
      name: row.name,
      folder: row.folder,
      kind: row.kind,
      status: row.status,
      tags: parseJson<string[]>(row.tags, []),
      fileCount: row.file_count,
      viewableFileCount: row.viewable_file_count,
      sliceCount: row.slice_count,
      printCount: row.print_count,
      lastPrintedAt: row.last_printed_at,
      activeSliceCount: row.active_slice_count,
      lastActivityAt: [row.last_printed_at, row.last_active_slice_at].reduce<string | null>((a, b) => (b !== null && (a === null || b > a) ? b : a), null),
      archived: row.archived_at !== null,
      thumbnailSliceId: row.thumbnail_slice_id,
      thumbnailVersion: row.thumbnail_hash === null ? null : thumbnailVersion(row.thumbnail_hash, row.thumbnail_render),
      missing: row.file_count > 0 && row.present_file_count === 0,
    };
  }

  /** Models whose name, folder, notes or file paths contain `q`. */
  list(q = ''): ModelSummary[] {
    const term = q.trim();
    if (!term) return this.summaryRows('1', []).map((r) => this.toSummary(r));
    const like = `%${escapeLike(term)}%`;
    return this.summaryRows(
      `(m.name LIKE ? ESCAPE '\\' OR m.folder LIKE ? ESCAPE '\\' OR m.notes LIKE ? ESCAPE '\\'
        OR EXISTS (SELECT 1 FROM model_files f WHERE f.model_id = m.id AND f.path LIKE ? ESCAPE '\\'))`,
      [like, like, like, like],
    ).map((r) => this.toSummary(r));
  }

  summary(id: number): ModelSummary | null {
    const row = this.summaryRows('m.id = ?', [id])[0];
    return row ? this.toSummary(row) : null;
  }

  refs(ids: number[]): Map<number, ModelRef> {
    const unique = [...new Set(ids)];
    if (!unique.length) return new Map();
    const rows = this.db
      .prepare(`SELECT id, name, kind FROM models WHERE id IN (${placeholders(unique.length)})`)
      .all(...unique) as unknown as ModelRef[];
    return new Map(rows.map((r) => [r.id, { id: r.id, name: r.name, kind: r.kind }]));
  }
}
