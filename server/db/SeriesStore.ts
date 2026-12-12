import type { DatabaseSync } from 'node:sqlite';
import type { SeriesRef } from '../../shared/types/SeriesRef.ts';
import type { SeriesSummary } from '../../shared/types/SeriesSummary.ts';
import type { SeriesInput } from '../../shared/types/SeriesInput.ts';
import { NOW_SQL } from './NowSql.ts';
import { placeholders } from './placeholders.ts';
import type { SeriesRow } from './SeriesRow.ts';
import type { SeriesSummaryRow } from './SeriesSummaryRow.ts';

const SUMMARY_COLUMNS = `r.*,
  (SELECT COUNT(*) FROM prints p WHERE p.series_id = r.id) AS print_count,
  (SELECT MAX(p.started_at) FROM prints p WHERE p.series_id = r.id) AS last_print_at`;

function toSummary(row: SeriesSummaryRow): SeriesSummary {
  return {
    id: row.id,
    name: row.name,
    goal: row.goal,
    printCount: row.print_count,
    lastPrintAt: row.last_print_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Reads and writes the `series` table. */
export class SeriesStore {
  private readonly db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.db = db;
  }

  /** All series, the most recently printed first. */
  list(): SeriesSummary[] {
    const rows = this.db
      .prepare(`SELECT ${SUMMARY_COLUMNS} FROM series r ORDER BY COALESCE(last_print_at, r.created_at) DESC, r.id DESC`)
      .all() as unknown as SeriesSummaryRow[];
    return rows.map(toSummary);
  }

  get(id: number): (SeriesSummary & Pick<SeriesRow, 'conclusion'>) | null {
    const row = this.db.prepare(`SELECT ${SUMMARY_COLUMNS} FROM series r WHERE r.id = ?`).get(id) as unknown as SeriesSummaryRow | undefined;
    return row ? { ...toSummary(row), conclusion: row.conclusion } : null;
  }

  refs(ids: number[]): Map<number, SeriesRef> {
    const unique = [...new Set(ids)];
    if (!unique.length) return new Map();
    const rows = this.db
      .prepare(`SELECT id, name FROM series WHERE id IN (${placeholders(unique.length)})`)
      .all(...unique) as unknown as SeriesRef[];
    return new Map(rows.map((r) => [r.id, { id: r.id, name: r.name }]));
  }

  create(input: SeriesInput): number {
    const result = this.db.prepare('INSERT INTO series (name, goal, conclusion) VALUES (?, ?, ?)').run(input.name, input.goal, input.conclusion);
    return Number(result.lastInsertRowid);
  }

  update(id: number, input: SeriesInput): boolean {
    const result = this.db
      .prepare(`UPDATE series SET name = ?, goal = ?, conclusion = ?, updated_at = ${NOW_SQL} WHERE id = ?`)
      .run(input.name, input.goal, input.conclusion, id);
    return Number(result.changes) > 0;
  }

  /** Deletes the series; its prints stay and lose their series. */
  delete(id: number): boolean {
    return Number(this.db.prepare('DELETE FROM series WHERE id = ?').run(id).changes) > 0;
  }
}
