import { defectLabel } from '../../../shared/vocab.ts';
import type { DefectId } from '../../../shared/types/DefectId.ts';

/** Defect labels; `max` keeps the first ones and adds a "+N" chip for the rest. */
export function DefectChips({ defects, max }: { defects: DefectId[]; max?: number }) {
  if (defects.length === 0) return null;
  const shown = max === undefined ? defects : defects.slice(0, max);
  const hidden = defects.length - shown.length;
  return (
    <span class="defects">
      {shown.map((d) => (
        <span key={d} class="defect">
          {defectLabel(d)}
        </span>
      ))}
      {hidden > 0 && <span class="defect">+{hidden}</span>}
    </span>
  );
}
