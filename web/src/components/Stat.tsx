import type { ComponentChildren } from 'preact';

/** Label and value cell of a data grid. */
export function Stat({ label, children }: { label: string; children: ComponentChildren }) {
  return (
    <div class="stat">
      <span class="stat-label">{label}</span>
      <span class="stat-value">{children}</span>
    </div>
  );
}
