/** Stroke icon from `ICONS`. */
export function Icon({ d, size = 20 }: { d: string; size?: number }) {
  return (
    <svg class="icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
