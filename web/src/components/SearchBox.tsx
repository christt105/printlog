import { useEffect, useRef, useState } from 'preact/hooks';
import { ICONS } from '../icons.ts';
import { Icon } from './Icon.tsx';

interface Props {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  /** Milliseconds to wait after typing before calling `onChange`. */
  delay?: number;
  autoFocus?: boolean;
}

/** Search input with a clear button; reports changes after a short pause. */
export function SearchBox({ value, onChange, placeholder, delay = 250, autoFocus = false }: Props) {
  const [text, setText] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => setText(value), [value]);
  useEffect(() => {
    if (autoFocus) input.current?.focus();
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const update = (next: string, immediate = false) => {
    setText(next);
    if (timer.current) clearTimeout(timer.current);
    if (immediate || delay === 0) onChange(next);
    else timer.current = setTimeout(() => onChange(next), delay);
  };

  return (
    <label class="search">
      <Icon d={ICONS.search} size={18} />
      <input
        ref={input}
        type="search"
        value={text}
        placeholder={placeholder}
        aria-label={placeholder}
        enterKeyHint="search"
        onInput={(e) => update(e.currentTarget.value)}
      />
      {text && (
        <button type="button" class="icon-button" aria-label="Borrar búsqueda" onClick={() => update('', true)}>
          <Icon d={ICONS.close} size={18} />
        </button>
      )}
    </label>
  );
}
