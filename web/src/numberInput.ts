/** Parses a number typed by hand, accepting a comma as decimal separator; null when empty or invalid. */
export function parseDecimal(text: string): number | null {
  const clean = text.trim().replace(',', '.');
  if (clean === '') return null;
  const value = Number(clean);
  return Number.isFinite(value) ? value : null;
}

/** Text for a number input field. */
export function numberText(value: number | null): string {
  return value === null ? '' : String(value);
}
