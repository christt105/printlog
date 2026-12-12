import type { ModelInput } from '../../shared/types/ModelInput.ts';
import { isRecord, trimmed } from './fields.ts';
import type { ParseResult } from './ParseResult.ts';

const fail = (error: string): ParseResult<never> => ({ ok: false, error });

function optionalText(value: unknown): string | null | undefined {
  if (value === undefined || value === null) return null;
  return typeof value === 'string' ? value.trim() || null : undefined;
}

/** Validates the body of `POST /api/models` and `PUT /api/models/:id`; `requireName` is true for models without a folder. */
export function parseModelInput(body: unknown, requireName: boolean): ParseResult<ModelInput> {
  if (!isRecord(body)) return fail('Cuerpo inválido');
  const name = trimmed(body.name);
  if (requireName && !name) return fail('Falta el nombre');
  const sourceUrl = optionalText(body.sourceUrl);
  const author = optionalText(body.author);
  const license = optionalText(body.license);
  const status = optionalText(body.status);
  if (sourceUrl === undefined || author === undefined || license === undefined || status === undefined) return fail('Texto inválido');
  if (sourceUrl !== null && !/^https?:\/\//i.test(sourceUrl)) return fail('Enlace inválido');
  const notes = body.notes ?? '';
  if (typeof notes !== 'string') return fail('Notas inválidas');
  const tagsValue = body.tags ?? [];
  if (!Array.isArray(tagsValue) || !tagsValue.every((t) => typeof t === 'string')) return fail('Etiquetas inválidas');
  const tags = [...new Set((tagsValue as string[]).map((t) => t.trim()).filter((t) => t !== ''))];
  return { ok: true, value: { ...(name ? { name } : {}), notes, sourceUrl, author, license, tags, status } };
}
