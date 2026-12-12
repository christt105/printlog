/** Number typed in a text field, accepting a comma as decimal point: `null` when empty, `NaN` when invalid. */
export function parseNumberInput(value: string): number | null {
  const text = value.trim().replace(',', '.');
  if (text === '') return null;
  return /^-?\d+(\.\d+)?$|^-?\.\d+$/.test(text) ? Number(text) : Number.NaN;
}

/** A number as a text field value, with a comma as decimal point. */
export function numberInputValue(value: number | null): string {
  return value === null ? '' : String(value).replace('.', ',');
}
