import { fillLevel } from '../spoolText.ts';

/** Bar showing how much of a spool is left. */
export function SpoolBar({ percentLeft }: { percentLeft: number }) {
  const width = Math.min(100, Math.max(0, percentLeft));
  return (
    <div class="spool-bar" role="img" aria-label={`Queda el ${Math.round(percentLeft)} %`}>
      <div class={`spool-bar-fill ${fillLevel(percentLeft)}`} style={{ width: `${width}%` }} />
    </div>
  );
}
