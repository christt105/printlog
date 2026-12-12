import { topBuckets } from '../../../shared/inventory/topBuckets.ts';
import type { FilamentUsageBlock } from '../../../shared/types/FilamentUsageBlock.ts';
import { Section } from './Section.tsx';
import { ResultStack } from './ResultStack.tsx';
import { UsageBars } from './UsageBars.tsx';

const TOP = 8;

/** Where the filament of a usage block went: by result, by model and by series. */
export function UsageSections({ usage }: { usage: FilamentUsageBlock }) {
  return (
    <>
      <Section title="Por resultado">
        <div class="card pad">
          <ResultStack grams={usage.gramsByResult} />
        </div>
      </Section>
      <Section title="Por modelo" count={usage.byModel.length}>
        <div class="card pad">
          {usage.byModel.length === 0 ? (
            <p class="muted">Sin datos.</p>
          ) : (
            <UsageBars buckets={topBuckets(usage.byModel, TOP)} hrefOf={(b) => (b.id === null ? null : `/modelo/${b.id}`)} />
          )}
        </div>
      </Section>
      <Section title="Por serie" count={usage.bySeries.length}>
        <div class="card pad">
          {usage.bySeries.length === 0 ? (
            <p class="muted">Sin datos.</p>
          ) : (
            <UsageBars buckets={topBuckets(usage.bySeries, TOP)} hrefOf={(b) => (b.id === null ? null : `/serie/${b.id}`)} />
          )}
        </div>
      </Section>
    </>
  );
}
