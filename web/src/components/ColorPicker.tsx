const PRESETS = ['#111111', '#f5f5f5', '#9e9e9e', '#d32f2f', '#f57c00', '#fbc02d', '#388e3c', '#0288d1', '#1a237e', '#7b1fa2', '#e91e8c', '#795548'];

interface Props {
  value: string | null;
  onChange: (hex: string | null) => void;
}

/** Native colour input with a few common filament colours and a way to leave the colour unset. */
export function ColorPicker({ value, onChange }: Props) {
  return (
    <div class="color-picker">
      <div class="color-main">
        <input
          class="color-input"
          type="color"
          value={value ?? '#cccccc'}
          aria-label="Elegir color"
          onInput={(e) => onChange(e.currentTarget.value.toLowerCase())}
        />
        <span class="color-code">{value ?? 'Sin color'}</span>
        {value !== null && (
          <button type="button" class="small" onClick={() => onChange(null)}>
            Quitar
          </button>
        )}
      </div>
      <div class="color-presets">
        {PRESETS.map((hex) => (
          <button
            key={hex}
            type="button"
            class="color-preset"
            style={{ background: hex }}
            aria-label={`Color ${hex}`}
            aria-pressed={value === hex}
            onClick={() => onChange(hex)}
          />
        ))}
      </div>
    </div>
  );
}
