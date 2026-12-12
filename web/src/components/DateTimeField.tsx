import { localNow } from '../localTime.ts';

interface Props {
  id: string;
  /** Naive local `YYYY-MM-DDTHH:MM:SS`. */
  value: string;
  onChange: (value: string) => void;
}

const QUICK: { label: string; offset: number }[] = [
  { label: 'Ahora', offset: 0 },
  { label: 'Hace 1 h', offset: -3600 },
  { label: 'Ayer', offset: -86400 },
];

/** Date and time input with quick chips for the usual values. */
export function DateTimeField({ id, value, onChange }: Props) {
  return (
    <div class="datetime-field">
      <input
        id={id}
        class="form-input"
        type="datetime-local"
        step={60}
        value={value.slice(0, 16)}
        onChange={(e) => e.currentTarget.value && onChange(`${e.currentTarget.value.slice(0, 16)}:00`)}
      />
      <div class="chip-wrap">
        {QUICK.map((q) => (
          <button key={q.label} type="button" class="chip small" onClick={() => onChange(localNow(q.offset))}>
            {q.label}
          </button>
        ))}
      </div>
    </div>
  );
}
