import type { SpoolInput } from '../../shared/types/SpoolInput.ts';
import { isoDate, isRecord, trimmed } from './fields.ts';
import type { ParseResult } from './ParseResult.ts';

const fail = (error: string): ParseResult<never> => ({ ok: false, error });

function optionalText(value: unknown): string | null | undefined {
  if (value === undefined || value === null) return null;
  return typeof value === 'string' ? value.trim() || null : undefined;
}

function optionalNumber(value: unknown, min: number): number | null | undefined {
  if (value === undefined || value === null) return null;
  return typeof value === 'number' && Number.isFinite(value) && value >= min ? value : undefined;
}

/** Validates the body of `POST /api/spools` and `PUT /api/spools/:id`. */
export function parseSpoolInput(body: unknown): ParseResult<SpoolInput> {
  if (!isRecord(body)) return fail('Cuerpo inválido');
  const material = trimmed(body.material);
  if (!material) return fail('Falta el material');
  const brand = optionalText(body.brand);
  const color = optionalText(body.color);
  if (brand === undefined || color === undefined) return fail('Texto inválido');
  const colorHex = optionalText(body.colorHex);
  if (colorHex === undefined || (colorHex !== null && !/^#[0-9a-fA-F]{6}$/.test(colorHex))) return fail('Color inválido');
  if (typeof body.initialGrams !== 'number' || !Number.isFinite(body.initialGrams) || body.initialGrams <= 0) {
    return fail('Gramos iniciales inválidos');
  }
  const spoolWeightGrams = optionalNumber(body.spoolWeightGrams, 0);
  if (spoolWeightGrams === undefined) return fail('Peso del carrete inválido');
  const price = optionalNumber(body.price, 0);
  if (price === undefined) return fail('Precio inválido');
  const purchasedOn = body.purchasedOn === undefined || body.purchasedOn === null ? null : isoDate(body.purchasedOn);
  if (body.purchasedOn !== undefined && body.purchasedOn !== null && purchasedOn === null) return fail('Fecha de compra inválida');
  const notes = body.notes ?? '';
  if (typeof notes !== 'string') return fail('Notas inválidas');
  const archived = body.archived ?? false;
  if (typeof archived !== 'boolean') return fail('Archivada inválido');
  return {
    ok: true,
    value: { brand, material, color, colorHex: colorHex?.toLowerCase() ?? null, initialGrams: body.initialGrams, spoolWeightGrams, price, purchasedOn, notes, archived },
  };
}
