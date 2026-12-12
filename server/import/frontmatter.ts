import { parse } from 'yaml';

export interface SplitNote {
  data: Record<string, unknown>;
  body: string;
}

/** Splits a leading `---` YAML block from the Markdown body. A note without valid frontmatter yields empty data. */
export function splitFrontmatter(source: string): SplitNote {
  const text = source.replace(/^﻿/, '').replace(/\r\n/g, '\n');
  const match = /^---\n([\s\S]*?)\n---[ \t]*(?:\n|$)/.exec(text);
  if (!match) return { data: {}, body: text };
  const parsed: unknown = parse(match[1] ?? '');
  const data = parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {};
  return { data, body: text.slice(match[0].length) };
}
