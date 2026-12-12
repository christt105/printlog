/** Converts Obsidian wikilinks to plain text: `[[a|b]]` becomes `b`, `[[a/b#h]]` becomes `b`. */
export function stripWikilinks(text: string): string {
  return text.replace(/!?\[\[([^\]]*)\]\]/g, (_all, inner: string) => {
    const pipe = inner.indexOf('|');
    if (pipe >= 0) return inner.slice(pipe + 1);
    return wikilinkTarget(inner);
  });
}

/** Last path segment of a wikilink target, without alias or heading. */
export function wikilinkTarget(inner: string): string {
  const target = (inner.split('|')[0] ?? '').split('#')[0] ?? '';
  return (target.split('/').pop() ?? '').trim();
}

/** The plain name inside a frontmatter wikilink value such as `"[[a/b|c]]"`, or null. */
export function wikilinkName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const match = /\[\[([^\]]*)\]\]/.exec(value);
  if (!match) return null;
  return wikilinkTarget(match[1] ?? '') || null;
}

/** Removes the first H1 line. */
export function dropTitle(body: string): string {
  return body.replace(/^\s*# .*\n?/, '');
}

export interface SectionSplit {
  without: string;
  section: string | null;
}

/** Cuts the H2 section whose heading matches `heading` (up to the next H1/H2 or the end). */
export function cutSection(body: string, heading: RegExp): SectionSplit {
  const lines = body.split('\n');
  const start = lines.findIndex((line) => /^## /.test(line) && heading.test(line.slice(3).trim()));
  if (start < 0) return { without: body, section: null };
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    if (/^#{1,2} /.test(lines[i] ?? '')) {
      end = i;
      break;
    }
  }
  return {
    without: [...lines.slice(0, start), ...lines.slice(end)].join('\n'),
    section: lines.slice(start + 1, end).join('\n'),
  };
}

export function asString(value: unknown): string | null {
  if (typeof value === 'string') return value.trim() === '' ? null : value.trim();
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === 'number') return String(value);
  return null;
}

export function asNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && /^\s*-?\d+([.,]\d+)?\s*$/.test(value)) return Number(value.replace(',', '.'));
  return null;
}

export function asStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map(asString).filter((item): item is string => item !== null);
}

const LIBRARY_ROOT = '/files/Disco/30-39_Creativo/31_3D_Modeling_Printing/';

/** Library-relative, URL-decoded path from a FileBrowser URL, or null when the URL points elsewhere. */
export function libraryFolder(value: unknown): string | null {
  const url = asString(value);
  if (url === null) return null;
  const at = url.indexOf(LIBRARY_ROOT);
  if (at < 0) return null;
  const rel = url.slice(at + LIBRARY_ROOT.length).split(/[?#]/)[0] ?? '';
  let decoded: string;
  try {
    decoded = decodeURIComponent(rel);
  } catch {
    decoded = rel;
  }
  decoded = decoded.replace(/\/+$/, '');
  return decoded === '' ? null : decoded;
}
