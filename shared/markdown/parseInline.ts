import type { MarkdownInline } from './MarkdownInline.ts';

const TOKEN =
  /`([^`]+)`|\*\*(.+?)\*\*|__(.+?)__|\[\[([^\]|]+)(?:\|([^\]]+))?\]\]|\[([^\]]+)\]\(([^)\s]+)\)|(https?:\/\/[^\s<>]*[^\s<>().,;:!?'"])|\*([^*\s](?:[^*]*[^*\s])?)\*|(?<![\p{L}\p{N}])_([^_\s](?:[^_]*[^_\s])?)_(?![\p{L}\p{N}])/gu;

function isSafeHref(href: string): boolean {
  return /^(https?:\/\/|mailto:)/i.test(href);
}

/** Parses inline Markdown: code, bold, italics, links, bare URLs and Obsidian wiki links (as text). */
export function parseInline(text: string): MarkdownInline[] {
  const out: MarkdownInline[] = [];
  const pushText = (value: string) => {
    if (!value) return;
    const last = out.at(-1);
    if (last?.type === 'text') last.text += value;
    else out.push({ type: 'text', text: value });
  };
  let index = 0;
  for (const match of text.matchAll(TOKEN)) {
    pushText(text.slice(index, match.index));
    index = match.index + match[0].length;
    const [, code, strongA, strongB, wikiTarget, wikiAlias, linkText, linkHref, bareUrl, emA, emB] = match;
    if (code !== undefined) out.push({ type: 'code', text: code });
    else if (strongA !== undefined || strongB !== undefined) out.push({ type: 'strong', children: parseInline(strongA ?? strongB!) });
    else if (wikiTarget !== undefined) pushText(wikiAlias ?? wikiTarget);
    else if (linkText !== undefined) {
      const children = parseInline(linkText);
      if (isSafeHref(linkHref!)) out.push({ type: 'link', href: linkHref!, children });
      else for (const child of children) child.type === 'text' ? pushText(child.text) : out.push(child);
    } else if (bareUrl !== undefined) out.push({ type: 'link', href: bareUrl, children: [{ type: 'text', text: bareUrl }] });
    else out.push({ type: 'em', children: parseInline(emA ?? emB!) });
  }
  pushText(text.slice(index));
  return out;
}
