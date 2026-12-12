import type { DatabaseSync } from 'node:sqlite';
import type { EventInput } from '../../shared/types/EventInput.ts';
import type { PrinterEvent } from '../../shared/types/PrinterEvent.ts';
import type { EventRow } from './EventRow.ts';
import { NOW_SQL } from './NowSql.ts';
import { placeholders } from './placeholders.ts';

export function toEvent(row: EventRow): PrinterEvent {
  return {
    id: row.id,
    occurredAt: row.occurred_at,
    kind: row.kind,
    title: row.title,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Reads and writes the `events` table, the printer maintenance log. */
export class EventStore {
  private readonly db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.db = db;
  }

  list(): PrinterEvent[] {
    const rows = this.db.prepare('SELECT * FROM events ORDER BY occurred_at DESC, id DESC').all() as unknown as EventRow[];
    return rows.map(toEvent);
  }

  get(id: number): PrinterEvent | null {
    const row = this.db.prepare('SELECT * FROM events WHERE id = ?').get(id) as unknown as EventRow | undefined;
    return row ? toEvent(row) : null;
  }

  byIds(ids: number[]): Map<number, PrinterEvent> {
    const unique = [...new Set(ids)];
    if (!unique.length) return new Map();
    const rows = this.db.prepare(`SELECT * FROM events WHERE id IN (${placeholders(unique.length)})`).all(...unique) as unknown as EventRow[];
    return new Map(rows.map((r) => [r.id, toEvent(r)]));
  }

  create(input: EventInput): number {
    const result = this.db
      .prepare('INSERT INTO events (occurred_at, kind, title, notes) VALUES (?, ?, ?, ?)')
      .run(input.occurredAt, input.kind, input.title, input.notes);
    return Number(result.lastInsertRowid);
  }

  update(id: number, input: EventInput): boolean {
    const result = this.db
      .prepare(`UPDATE events SET occurred_at = ?, kind = ?, title = ?, notes = ?, updated_at = ${NOW_SQL} WHERE id = ?`)
      .run(input.occurredAt, input.kind, input.title, input.notes, id);
    return Number(result.changes) > 0;
  }

  delete(id: number): boolean {
    return Number(this.db.prepare('DELETE FROM events WHERE id = ?').run(id).changes) > 0;
  }
}
