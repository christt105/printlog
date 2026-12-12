import type { DatabaseSync } from 'node:sqlite';
import type { Spool } from '../../shared/types/Spool.ts';
import type { SpoolInput } from '../../shared/types/SpoolInput.ts';
import type { SpoolRef } from '../../shared/types/SpoolRef.ts';
import { NOW_SQL } from './NowSql.ts';
import { placeholders } from './placeholders.ts';
import type { SpoolRow } from './SpoolRow.ts';

function toSpool(row: SpoolRow): Spool {
  return {
    id: row.id,
    brand: row.brand,
    material: row.material,
    color: row.color,
    colorHex: row.color_hex,
    initialGrams: row.initial_grams,
    spoolWeightGrams: row.spool_weight_grams,
    price: row.price,
    purchasedOn: row.purchased_on,
    notes: row.notes,
    archived: row.archived === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function values(input: SpoolInput) {
  return [
    input.brand,
    input.material,
    input.color,
    input.colorHex,
    input.initialGrams,
    input.spoolWeightGrams,
    input.price,
    input.purchasedOn,
    input.notes,
    input.archived ? 1 : 0,
  ] as const;
}

/** Reads and writes the `spools` table. */
export class SpoolStore {
  private readonly db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.db = db;
  }

  /** All spools, active ones first and the most recently bought first within each group. */
  list(): Spool[] {
    const rows = this.db
      .prepare('SELECT * FROM spools ORDER BY archived, COALESCE(purchased_on, created_at) DESC, id DESC')
      .all() as unknown as SpoolRow[];
    return rows.map(toSpool);
  }

  get(id: number): Spool | null {
    const row = this.db.prepare('SELECT * FROM spools WHERE id = ?').get(id) as unknown as SpoolRow | undefined;
    return row ? toSpool(row) : null;
  }

  refs(ids: number[]): Map<number, SpoolRef> {
    const unique = [...new Set(ids)];
    if (!unique.length) return new Map();
    const rows = this.db
      .prepare(`SELECT id, brand, material, color, color_hex FROM spools WHERE id IN (${placeholders(unique.length)})`)
      .all(...unique) as unknown as Pick<SpoolRow, 'id' | 'brand' | 'material' | 'color' | 'color_hex'>[];
    return new Map(rows.map((r) => [r.id, { id: r.id, brand: r.brand, material: r.material, color: r.color, colorHex: r.color_hex }]));
  }

  create(input: SpoolInput): number {
    const result = this.db
      .prepare(
        `INSERT INTO spools (brand, material, color, color_hex, initial_grams, spool_weight_grams, price, purchased_on, notes, archived)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(...values(input));
    return Number(result.lastInsertRowid);
  }

  update(id: number, input: SpoolInput): boolean {
    const result = this.db
      .prepare(
        `UPDATE spools SET brand = ?, material = ?, color = ?, color_hex = ?, initial_grams = ?, spool_weight_grams = ?, price = ?,
           purchased_on = ?, notes = ?, archived = ?, updated_at = ${NOW_SQL} WHERE id = ?`,
      )
      .run(...values(input), id);
    return Number(result.changes) > 0;
  }

  delete(id: number): boolean {
    return Number(this.db.prepare('DELETE FROM spools WHERE id = ?').run(id).changes) > 0;
  }
}
