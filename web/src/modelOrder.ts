import type { ModelSummary } from '../../shared/types/ModelSummary.ts';

/**
 * Sort order for model lists: archived last, then by last activity (the most recent of the last print and the last
 * slice that is neither discarded nor archived), then models that have such slices, then the rest by name.
 */
export function byActivity(a: ModelSummary, b: ModelSummary): number {
  return (
    Number(a.archived) - Number(b.archived) ||
    (b.lastActivityAt ?? '').localeCompare(a.lastActivityAt ?? '') ||
    Number(b.activeSliceCount > 0) - Number(a.activeSliceCount > 0) ||
    a.name.localeCompare(b.name, 'es', { sensitivity: 'base' })
  );
}
