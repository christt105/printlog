import { CALIBRATION_PARAMETERS, unitForParameter } from '../../../shared/calibration/calibrationParameters.ts';
import type { CalibrationDraft } from '../forms/CalibrationDraft.ts';

interface Props {
  value: CalibrationDraft;
  onChange: (value: CalibrationDraft) => void;
  error?: string | null;
}

/** What a calibration print tested: parameter, range, chosen value and unit. */
export function CalibrationFields({ value, onChange, error }: Props) {
  const set = (patch: Partial<CalibrationDraft>) => onChange({ ...value, ...patch });
  const number = (key: 'from' | 'to' | 'chosen', label: string) => (
    <label class="form-sub">
      <span>{label}</span>
      <input class="form-input" type="text" inputMode="decimal" value={value[key]} onInput={(e) => set({ [key]: e.currentTarget.value })} />
    </label>
  );
  return (
    <div class="calibration-fields">
      <label class="form-sub">
        <span>Parámetro</span>
        <input
          class="form-input"
          type="text"
          list="calibration-parameters"
          value={value.parameter}
          placeholder="Temperatura, Retracción…"
          onInput={(e) => {
            const parameter = e.currentTarget.value;
            const unit = unitForParameter(parameter);
            set(unit !== null && !value.unit ? { parameter, unit } : { parameter });
          }}
        />
        <datalist id="calibration-parameters">
          {CALIBRATION_PARAMETERS.map((p) => (
            <option key={p.name} value={p.name} />
          ))}
        </datalist>
      </label>
      <div class="form-pair">
        {number('from', 'Desde')}
        {number('to', 'Hasta')}
      </div>
      <div class="form-pair">
        {number('chosen', 'Valor elegido')}
        <label class="form-sub">
          <span>Unidad</span>
          <input class="form-input" type="text" value={value.unit} placeholder="°C, mm, %" onInput={(e) => set({ unit: e.currentTarget.value })} />
        </label>
      </div>
      {error && (
        <p class="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
