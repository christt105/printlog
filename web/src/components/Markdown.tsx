import type { ComponentChildren } from 'preact';
import { parseMarkdown } from '../../../shared/markdown/parseMarkdown.ts';
import type { MarkdownBlock } from '../../../shared/markdown/MarkdownBlock.ts';
import type { MarkdownInline } from '../../../shared/markdown/MarkdownInline.ts';

function inline(nodes: MarkdownInline[]): ComponentChildren {
  return nodes.map((node, i) => {
    switch (node.type) {
      case 'text':
        return node.text;
      case 'break':
        return <br key={i} />;
      case 'code':
        return <code key={i}>{node.text}</code>;
      case 'strong':
        return <strong key={i}>{inline(node.children)}</strong>;
      case 'em':
        return <em key={i}>{inline(node.children)}</em>;
      case 'link':
        return (
          <a key={i} href={node.href} target="_blank" rel="noreferrer">
            {inline(node.children)}
          </a>
        );
    }
  });
}

function block(node: MarkdownBlock, i: number) {
  switch (node.type) {
    case 'paragraph':
      return <p key={i}>{inline(node.children)}</p>;
    case 'heading':
      return node.level <= 2 ? <h3 key={i}>{inline(node.children)}</h3> : <h4 key={i}>{inline(node.children)}</h4>;
    case 'code':
      return <pre key={i}>{node.text}</pre>;
    case 'list': {
      const items = node.items.map((item, j) => <li key={j}>{inline(item)}</li>);
      return node.ordered ? <ol key={i}>{items}</ol> : <ul key={i}>{items}</ul>;
    }
  }
}

/** Renders note text with the small Markdown subset of `parseMarkdown`, never as raw HTML. */
export function Markdown({ text }: { text: string }) {
  return <div class="markdown">{parseMarkdown(text).map(block)}</div>;
}
