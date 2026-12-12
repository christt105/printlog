import { WrapChips } from './WrapChips.tsx';

interface Props {
  options: string[];
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder: string;
  id: string;
  inputMode?: 'text' | 'decimal';
}

/** Chips for the usual values plus a free text field for anything else; both edit the same value. */
export function ChipsWithFree({ options, value, onChange, label, placeholder, id, inputMode = 'text' }: Props) {
  return (
    <div class="chips-free">
      <WrapChips label={label} options={options.map((o) => ({ value: o, label: o }))} value={value} onChange={onChange} />
      <input id={id} class="lf-input" type="text" inputMode={inputMode} placeholder={placeholder} value={value} onInput={(e) => onChange(e.currentTarget.value)} />
    </div>
  );
}
