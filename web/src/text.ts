import { formatDuration } from '../../shared/dates.ts';
import { formatGrams, formatMm, formatTemp } from '../../shared/format.ts';
import type { SliceSummary } from '../../shared/types/SliceSummary.ts';

/** File name without the `.gcode` extension, which every slice has. */
export function sliceName(fileName: string): string {
  return fileName.replace(/\.gcode$/i, '');
}

/** The few slice parameters that tell versions of a piece apart, already formatted. */
export function sliceFacts(slice: Pick<SliceSummary, 'estimatedSeconds' | 'totalGrams' | 'layerHeight' | 'nozzleTemp'>): string[] {
  const facts: string[] = [];
  if (slice.estimatedSeconds !== null) facts.push(formatDuration(slice.estimatedSeconds));
  if (slice.totalGrams !== null) facts.push(formatGrams(slice.totalGrams));
  if (slice.layerHeight !== null) facts.push(formatMm(slice.layerHeight));
  if (slice.nozzleTemp !== null) facts.push(formatTemp(slice.nozzleTemp));
  return facts;
}

/** Explains why the scanner linked a slice to its model, from a reason like `object:soporte.stl`. */
export function linkReasonText(reason: string | null): string {
  if (!reason) return 'Enlazado automáticamente';
  const [kind, ...rest] = reason.split(':');
  const value = rest.join(':');
  switch (kind) {
    case 'object':
      return `Automático, por el objeto «${value}»`;
    case 'file':
      return `Automático, por el nombre del archivo «${value}»`;
    case 'folder':
      return `Automático, por la carpeta «${value}»`;
    default:
      return `Automático (${reason})`;
  }
}

/** Plural helper: `count(3, 'laminado', 'laminados')` is "3 laminados". */
export function count(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** Summary line of a collapsed long value: "Ver valor (12 líneas)". */
export function longValueSummary(value: string): string {
  const lines = value.split(/\n|\\n/).length;
  return lines > 1 ? `Ver valor (${lines} líneas)` : 'Ver valor';
}

/** Long config values keep escaped newlines from the G-code header; shows them as real ones. */
export function unescapeValue(value: string): string {
  return value.replaceAll('\\n', '\n');
}
