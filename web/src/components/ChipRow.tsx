interface Props<T extends string> {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}

/** Single-choice row of filter chips that scrolls sideways when it does not fit. */
export function ChipRow<T extends string>({ options, value, onChange, label }: Props<T>) {
  return (
    <div class="chip-row" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" class="chip" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
