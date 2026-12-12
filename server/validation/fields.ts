import { naiveToMs } from '../photos/naiveLocal.ts';

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isPositiveInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

/** A trimmed string, or `null` when the value is not a string. */
export function trimmed(value: unknown): string | null {
  return typeof value === 'string' ? value.trim() : null;
}

/** `YYYY-MM-DDTHH:MM[:SS]` normalised to seconds, or `null` when it is not a valid naive local date time. */
export function naiveDateTime(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const match = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(:\d{2})?$/.exec(value);
  if (!match) return null;
  const normalized = `${match[1]}${match[2] ?? ':00'}`;
  try {
    return new Date(naiveToMs(normalized)).toISOString().slice(0, 19) === normalized ? normalized : null;
  } catch {
    return null;
  }
}

/** `YYYY-MM-DD`, or `null` when it is not a real date. */
export function isoDate(value: unknown): string | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  return naiveDateTime(`${value}T00:00:00`) === null ? null : value;
}
