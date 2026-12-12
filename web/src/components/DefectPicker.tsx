import { DEFECT_IDS, defectLabel } from '../../../shared/vocab.ts';
import type { DefectId } from '../../../shared/types/DefectId.ts';

/** Multiple-choice defect chips that wrap onto several lines. */
export function DefectPicker({ value, onChange }: { value: DefectId[]; onChange: (value: DefectId[]) => void }) {
  const toggle = (d: DefectId) => onChange(value.includes(d) ? value.filter((x) => x !== d) : DEFECT_IDS.filter((x) => x === d || value.includes(x)));
  return (
    <div class="chip-wrap" role="group" aria-label="Defectos">
      {DEFECT_IDS.map((d) => (
        <button key={d} type="button" class="chip" aria-pressed={value.includes(d)} onClick={() => toggle(d)}>
          {defectLabel(d)}
        </button>
      ))}
    </div>
  );
}
