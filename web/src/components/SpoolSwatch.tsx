/** Large colour disc of a spool, drawn as a reel with a hole. */
export function SpoolSwatch({ colorHex, size = 56 }: { colorHex: string | null; size?: number }) {
  const known = colorHex !== null && /^#[0-9a-f]{6}$/i.test(colorHex);
  return (
    <span
      class={`spool-swatch${known ? '' : ' unknown'}`}
      style={{ width: `${size}px`, height: `${size}px`, ...(known ? { background: colorHex! } : {}) }}
      aria-hidden="true"
    >
      <span class="spool-hole" />
    </span>
  );
}
