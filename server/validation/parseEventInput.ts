import { isEventKind } from '../../shared/vocab.ts';
import type { EventInput } from '../../shared/types/EventInput.ts';
import { isRecord, naiveDateTime, trimmed } from './fields.ts';
import type { ParseResult } from './ParseResult.ts';

/** Validates the body of `POST /api/events` and `PUT /api/events/:id`. */
export function parseEventInput(body: unknown): ParseResult<EventInput> {
  if (!isRecord(body)) return { ok: false, error: 'Cuerpo inválido' };
  const occurredAt = naiveDateTime(body.occurredAt);
  if (!occurredAt) return { ok: false, error: 'Fecha inválida' };
  if (!isEventKind(body.kind)) return { ok: false, error: 'Tipo inválido' };
  const title = trimmed(body.title);
  if (!title) return { ok: false, error: 'Falta el título' };
  const notes = body.notes ?? '';
  if (typeof notes !== 'string') return { ok: false, error: 'Notas inválidas' };
  return { ok: true, value: { occurredAt, kind: body.kind, title, notes } };
}
