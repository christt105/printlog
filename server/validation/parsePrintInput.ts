import { isDefectId, isPrintResult } from '../../shared/vocab.ts';
import type { DefectId } from '../../shared/types/DefectId.ts';
import type { PrintCalibration } from '../../shared/types/PrintCalibration.ts';
import type { PrintInput } from '../../shared/types/PrintInput.ts';
import { isPositiveInt, isRecord, naiveDateTime } from './fields.ts';
import type { ParseResult } from './ParseResult.ts';

const fail = (error: string): ParseResult<never> => ({ ok: false, error });

function optionalId(value: unknown): number | null | undefined {
  if (value === undefined || value === null) return null;
  return isPositiveInt(value) ? value : undefined;
}

function nullableNumber(value: unknown): number | null | undefined {
  if (value === undefined || value === null) return null;
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function parseCalibration(value: unknown): PrintCalibration | null | undefined {
  if (value === undefined || value === null) return null;
  if (!isRecord(value) || typeof value.parameter !== 'string' || !value.parameter.trim()) return undefined;
  const from = nullableNumber(value.from);
  const to = nullableNumber(value.to);
  const chosen = nullableNumber(value.chosen);
  const unit = value.unit === undefined || value.unit === null ? null : typeof value.unit === 'string' ? value.unit.trim() || null : undefined;
  if (from === undefined || to === undefined || chosen === undefined || unit === undefined) return undefined;
  return { parameter: value.parameter.trim(), from, to, chosen, unit };
}

/** Validates the body of `POST /api/prints` and `PUT /api/prints/:id`. Referenced ids are checked by the caller. */
export function parsePrintInput(body: unknown): ParseResult<PrintInput> {
  if (!isRecord(body)) return fail('Cuerpo inválido');
  const startedAt = naiveDateTime(body.startedAt);
  if (!startedAt) return fail('Fecha de inicio inválida');
  const sliceId = optionalId(body.sliceId);
  if (sliceId === undefined) return fail('Laminado inválido');
  const modelId = optionalId(body.modelId);
  if (modelId === undefined) return fail('Modelo inválido');
  const seriesId = optionalId(body.seriesId);
  if (seriesId === undefined) return fail('Serie inválida');
  const spoolId = optionalId(body.spoolId);
  if (spoolId === undefined) return fail('Bobina inválida');
  const result = body.result ?? null;
  if (result !== null && !isPrintResult(result)) return fail('Resultado inválido');
  const defectsValue = body.defects ?? [];
  if (!Array.isArray(defectsValue) || !defectsValue.every(isDefectId)) return fail('Defectos inválidos');
  const defects = [...new Set(defectsValue as DefectId[])];
  const rating = body.rating ?? null;
  if (rating !== null && !(typeof rating === 'number' && Number.isInteger(rating) && rating >= 1 && rating <= 5)) {
    return fail('Valoración inválida');
  }
  const gramsUsed = nullableNumber(body.gramsUsed);
  if (gramsUsed === undefined || (gramsUsed !== null && gramsUsed < 0)) return fail('Gramos inválidos');
  const notes = body.notes ?? '';
  const conclusion = body.conclusion ?? '';
  if (typeof notes !== 'string' || typeof conclusion !== 'string') return fail('Notas inválidas');
  const calibration = parseCalibration(body.calibration);
  if (calibration === undefined) return fail('Calibración inválida');
  return {
    ok: true,
    value: { sliceId, modelId, seriesId, spoolId, startedAt, result, defects, rating, gramsUsed, notes, conclusion, calibration },
  };
}
