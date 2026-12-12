import type { Context } from 'hono';
import type { ParseResult } from '../validation/ParseResult.ts';

export function parseId(value: string | undefined): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export const notFound = (c: Context) => c.json({ error: 'No existe' }, 404);

export async function readJson(c: Context): Promise<unknown> {
  return c.req.json().catch(() => null);
}

/** Reads and validates the JSON body, returning the value or a ready 400 response. */
export async function readInput<T>(c: Context, parse: (body: unknown) => ParseResult<T>): Promise<T | Response> {
  const parsed = parse(await readJson(c));
  return parsed.ok ? parsed.value : c.json({ error: parsed.error }, 400);
}
