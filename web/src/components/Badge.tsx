import type { ComponentChildren } from 'preact';

/** Small status label; `tone` picks the colour. */
export function Badge({ tone = 'neutral', children }: { tone?: 'neutral' | 'accent' | 'danger'; children: ComponentChildren }) {
  return <span class={`badge tone-${tone}`}>{children}</span>;
}
