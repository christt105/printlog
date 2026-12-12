import { describe, expect, it } from 'vitest';
import { parseInline } from '../shared/markdown/parseInline.ts';
import { parseMarkdown } from '../shared/markdown/parseMarkdown.ts';

describe('parseInline', () => {
  it('parses bold, italics and code', () => {
    expect(parseInline('a **b** *c* _d_ `e`')).toEqual([
      { type: 'text', text: 'a ' },
      { type: 'strong', children: [{ type: 'text', text: 'b' }] },
      { type: 'text', text: ' ' },
      { type: 'em', children: [{ type: 'text', text: 'c' }] },
      { type: 'text', text: ' ' },
      { type: 'em', children: [{ type: 'text', text: 'd' }] },
      { type: 'text', text: ' ' },
      { type: 'code', text: 'e' },
    ]);
  });

  it('keeps underscores inside words as text', () => {
    expect(parseInline('retraction_tower_PLA and 2 * 3 * 4')).toEqual([{ type: 'text', text: 'retraction_tower_PLA and 2 * 3 * 4' }]);
  });

  it('parses links and bare URLs, trimming trailing punctuation', () => {
    expect(parseInline('[web](https://example.com/a) y https://example.com/b.')).toEqual([
      { type: 'link', href: 'https://example.com/a', children: [{ type: 'text', text: 'web' }] },
      { type: 'text', text: ' y ' },
      { type: 'link', href: 'https://example.com/b', children: [{ type: 'text', text: 'https://example.com/b' }] },
      { type: 'text', text: '.' },
    ]);
  });

  it('renders unsafe links and wiki links as text', () => {
    expect(parseInline('[x](javascript:void) [[Nota|alias]] [[Otra]]')).toEqual([{ type: 'text', text: 'x alias Otra' }]);
  });
});

describe('parseMarkdown', () => {
  it('splits paragraphs and keeps single newlines as breaks', () => {
    expect(parseMarkdown('uno\ndos\n\ntres')).toEqual([
      {
        type: 'paragraph',
        children: [{ type: 'text', text: 'uno' }, { type: 'break' }, { type: 'text', text: 'dos' }],
      },
      { type: 'paragraph', children: [{ type: 'text', text: 'tres' }] },
    ]);
  });

  it('parses headings, lists and fenced code', () => {
    const blocks = parseMarkdown('## Ajustes\n- uno\n- **dos**\n  sigue\n1. a\n2) b\n\n```\nG28\nG1 X0\n```\nfin');
    expect(blocks.map((b) => b.type)).toEqual(['heading', 'list', 'list', 'code', 'paragraph']);
    expect(blocks[0]).toEqual({ type: 'heading', level: 2, children: [{ type: 'text', text: 'Ajustes' }] });
    expect(blocks[1]).toEqual({
      type: 'list',
      ordered: false,
      items: [
        [{ type: 'text', text: 'uno' }],
        [{ type: 'strong', children: [{ type: 'text', text: 'dos' }] }, { type: 'break' }, { type: 'text', text: 'sigue' }],
      ],
    });
    expect(blocks[2]).toMatchObject({ type: 'list', ordered: true, items: [[{ text: 'a' }], [{ text: 'b' }]] });
    expect(blocks[3]).toEqual({ type: 'code', text: 'G28\nG1 X0' });
  });

  it('returns nothing for empty text', () => {
    expect(parseMarkdown('  \n\n')).toEqual([]);
  });
});
