import type { SeriesInput } from '../../shared/types/SeriesInput.ts';
import { isRecord, trimmed } from './fields.ts';
import type { ParseResult } from './ParseResult.ts';

/** Validates the body of `POST /api/series` and `PUT /api/series/:id`. */
export function parseSeriesInput(body: unknown): ParseResult<SeriesInput> {
  if (!isRecord(body)) return { ok: false, error: 'Cuerpo inválido' };
  const name = trimmed(body.name);
  if (!name) return { ok: false, error: 'Falta el nombre' };
  const goal = body.goal ?? '';
  const conclusion = body.conclusion ?? '';
  if (typeof goal !== 'string' || typeof conclusion !== 'string') return { ok: false, error: 'Texto inválido' };
  return { ok: true, value: { name, goal, conclusion } };
}
