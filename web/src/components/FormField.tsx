import type { ComponentChildren } from 'preact';
import '../forms.css';

interface Props {
  label: string;
  /** Id of the control the label names; omit for a group of buttons. */
  htmlFor?: string;
  hint?: ComponentChildren;
  error?: string | null;
  children: ComponentChildren;
}

/** Labelled form block with an optional hint and an inline error. */
export function FormField({ label, htmlFor, hint, error, children }: Props) {
  return (
    <div class={`form-field${error ? ' invalid' : ''}`}>
      {htmlFor ? (
        <label class="form-label" for={htmlFor}>
          {label}
        </label>
      ) : (
        <span class="form-label">{label}</span>
      )}
      {children}
      {hint && <p class="form-hint">{hint}</p>}
      {error && (
        <p class="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
