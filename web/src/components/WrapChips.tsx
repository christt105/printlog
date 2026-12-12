interface Props {
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  label: string;
}

/** Single-choice chips that wrap onto several lines. */
export function WrapChips({ options, value, onChange, label }: Props) {
  return (
    <div class="wrap-chips" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" class="chip" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
