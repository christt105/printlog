import type { ComponentChildren } from 'preact';

interface Props {
  label: string;
  hint?: string;
  htmlFor?: string;
  children: ComponentChildren;
}

/** Form row: a label, the control and an optional hint below it. */
export function LabeledField({ label, hint, htmlFor, children }: Props) {
  return (
    <div class="lf">
      <label class="lf-label" for={htmlFor}>
        {label}
      </label>
      {children}
      {hint && <p class="lf-hint">{hint}</p>}
    </div>
  );
}
