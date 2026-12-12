const NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;
const PERCENT = /^([+-]?(\d+\.?\d*|\.\d+))%$/;

function unquote(value: string): string {
  let result = value.trim();
  while (result.length >= 2 && result.startsWith('"') && result.endsWith('"')) result = result.slice(1, -1).trim();
  return result;
}

function normalizeScalar(raw: string): string {
  const value = unquote(raw);
  const percent = PERCENT.exec(value);
  if (percent) return `${Number(percent[1])}%`;
  if (NUMBER.test(value)) return String(Number(value));
  return value;
}

function collapse(parts: string[]): string {
  return parts.every((part) => part === parts[0]) ? parts[0] : parts.join(',');
}

/**
 * Canonical form used only for comparing two values: trimmed, unquoted, numbers and percentages
 * normalized, and per-extruder lists whose entries are all equal collapsed to one entry.
 */
export function normalizeValue(raw: string): string {
  const value = unquote(raw);
  if (value.includes('\n') || /[\s{}]/.test(value)) return value;
  if (value.includes(',')) return collapse(value.split(',').map(normalizeScalar));
  if (value.includes(';')) {
    const parts = value.split(';').map(normalizeScalar);
    return parts.length > 1 ? collapse(parts) : parts[0];
  }
  return normalizeScalar(value);
}
