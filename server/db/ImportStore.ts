import type { DatabaseSync } from 'node:sqlite';

/** Reads and writes the `imports` table that makes the Obsidian import idempotent. */
export class ImportStore {
  private readonly db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.db = db;
  }

  /** The id of the record created from `source`, or null when it was never imported. */
  targetId(source: string): number | null {
    const row = this.db.prepare('SELECT target_id FROM imports WHERE source = ?').get(source) as { target_id: number } | undefined;
    return row?.target_id ?? null;
  }

  record(source: string, kind: string, targetId: number): void {
    this.db.prepare('INSERT INTO imports (source, kind, target_id) VALUES (?, ?, ?)').run(source, kind, targetId);
  }
}
