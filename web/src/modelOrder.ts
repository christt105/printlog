import type { ModelSummary } from '../../shared/types/ModelSummary.ts';

/** Sort order for model lists: most recently printed first, then models that have slices, then the rest by name. */
export function byActivity(a: ModelSummary, b: ModelSummary): number {
  return (
    (b.lastPrintedAt ?? '').localeCompare(a.lastPrintedAt ?? '') ||
    Number(b.sliceCount > 0) - Number(a.sliceCount > 0) ||
    a.name.localeCompare(b.name, 'es', { sensitivity: 'base' })
  );
}
