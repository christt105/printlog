/** Filament colour dot; a dashed ring when the slicer gives no colour. */
export function Swatch({ color }: { color: string | null }) {
  const valid = color !== null && /^#?[0-9a-f]{3,8}$/i.test(color);
  const css = valid ? (color!.startsWith('#') ? color! : `#${color}`) : undefined;
  return <span class={`swatch${css ? '' : ' unknown'}`} style={css ? { background: css } : undefined} aria-hidden="true" />;
}
