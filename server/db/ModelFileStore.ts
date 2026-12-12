import { basename } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { VIEWABLE_EXTENSIONS } from '../../shared/modelFormats.ts';
import type { ModelFile } from '../../shared/types/ModelFile.ts';
import type { ModelFileRow } from './ModelFileRow.ts';
import { placeholders } from './placeholders.ts';

function toModelFile(row: ModelFileRow): ModelFile {
  return {
    id: row.id,
    modelId: row.model_id,
    path: row.path,
    fileName: basename(row.path),
    ext: row.ext,
    size: row.size,
    viewable: VIEWABLE_EXTENSIONS.has(row.ext),
    missingSince: row.missing_since,
  };
}

/** Reads and writes the `model_files` table. */
export class ModelFileStore {
  private readonly db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.db = db;
  }

  all(): ModelFileRow[] {
    return this.db.prepare('SELECT * FROM model_files ORDER BY id').all() as unknown as ModelFileRow[];
  }

  row(id: number): ModelFileRow | null {
    return (this.db.prepare('SELECT * FROM model_files WHERE id = ?').get(id) as unknown as ModelFileRow | undefined) ?? null;
  }

  listByModel(modelId: number): ModelFile[] {
    const rows = this.db.prepare('SELECT * FROM model_files WHERE model_id = ? ORDER BY path').all(modelId) as unknown as ModelFileRow[];
    return rows.map(toModelFile);
  }

  insert(modelId: number, path: string, hash: string, size: number, mtimeMs: number, ext: string, now: string): number {
    const result = this.db
      .prepare(
        `INSERT INTO model_files (model_id, path, hash, size, mtime_ms, ext, first_seen, last_seen) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(modelId, path, hash, size, mtimeMs, ext, now, now);
    return Number(result.lastInsertRowid);
  }

  /** Points a known file at its new path (a rename or move) and marks it present. */
  relocate(id: number, path: string, ext: string, size: number, mtimeMs: number, now: string): void {
    this.db
      .prepare('UPDATE model_files SET path = ?, ext = ?, size = ?, mtime_ms = ?, missing_since = NULL, last_seen = ? WHERE id = ?')
      .run(path, ext, size, mtimeMs, now, id);
  }

  /** Records new content for a file that stayed at the same path. */
  updateContent(id: number, hash: string, size: number, mtimeMs: number): void {
    this.db.prepare('UPDATE model_files SET hash = ?, size = ?, mtime_ms = ? WHERE id = ?').run(hash, size, mtimeMs, id);
  }

  setModel(id: number, modelId: number): void {
    this.db.prepare('UPDATE model_files SET model_id = ? WHERE id = ?').run(modelId, id);
  }

  markSeen(ids: number[], now: string): void {
    for (let i = 0; i < ids.length; i += 500) {
      const chunk = ids.slice(i, i + 500);
      this.db
        .prepare(`UPDATE model_files SET last_seen = ?, missing_since = NULL WHERE id IN (${placeholders(chunk.length)})`)
        .run(now, ...chunk);
    }
  }

  markMissing(id: number, now: string): void {
    this.db.prepare('UPDATE model_files SET missing_since = ? WHERE id = ? AND missing_since IS NULL').run(now, id);
  }
}
