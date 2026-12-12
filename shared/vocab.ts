import type { DefectId } from './types/DefectId.ts';
import type { EventKind } from './types/EventKind.ts';
import type { PrintResult } from './types/PrintResult.ts';

export const RESULT_LABELS: Record<PrintResult, string> = {
  ok: 'Bien',
  partial: 'A medias',
  failed: 'Fallida',
};

export const DEFECT_LABELS: Record<DefectId, string> = {
  stringing: 'Hilos',
  overextrusion: 'Sobreextrusión',
  underextrusion: 'Subextrusión',
  first_layer: 'Primera capa',
  adhesion: 'No pega a la cama',
  warping: 'Warping',
  layer_shift: 'Capas desplazadas',
  layer_separation: 'Capas separadas',
  blobs: 'Grumos',
  elephant_foot: 'Pata de elefante',
  bridging: 'Puentes',
  overhangs: 'Voladizos',
  supports: 'Soportes',
  clog: 'Atasco',
  dimensions: 'Medidas',
  surface: 'Superficie',
};

export const PRINT_RESULTS = Object.keys(RESULT_LABELS) as PrintResult[];
export const DEFECT_IDS = Object.keys(DEFECT_LABELS) as DefectId[];

export function isPrintResult(value: unknown): value is PrintResult {
  return typeof value === 'string' && Object.hasOwn(RESULT_LABELS, value);
}

export function isDefectId(value: unknown): value is DefectId {
  return typeof value === 'string' && Object.hasOwn(DEFECT_LABELS, value);
}

/** Label for a result; `null` means the print has no result yet. */
export function resultLabel(result: PrintResult | null): string {
  return result === null ? 'Pendiente' : RESULT_LABELS[result];
}

export function defectLabel(defect: DefectId): string {
  return DEFECT_LABELS[defect];
}

export const EVENT_KIND_LABELS: Record<EventKind, string> = {
  maintenance: 'Mantenimiento',
  calibration: 'Calibración',
  mod: 'Modificación',
  other: 'Otro',
};

export const EVENT_KINDS = Object.keys(EVENT_KIND_LABELS) as EventKind[];

export function isEventKind(value: unknown): value is EventKind {
  return typeof value === 'string' && Object.hasOwn(EVENT_KIND_LABELS, value);
}
