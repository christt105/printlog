import { readFile } from 'node:fs/promises';
import type { ParsedGcode } from './ParsedGcode.ts';
import { parseGcode } from './parseGcode.ts';

/** Reads a whole G-code file and parses it. */
export async function parseGcodeFile(path: string, timeZone?: string): Promise<ParsedGcode> {
  return parseGcode(await readFile(path, 'utf8'), timeZone);
}
