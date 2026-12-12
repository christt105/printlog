import type { FilamentUsage } from '../types/FilamentUsage.ts';
import type { FilamentUsageBlock } from '../types/FilamentUsageBlock.ts';
import type { InventoryPrintUsage } from '../types/InventoryPrintUsage.ts';
import type { InventorySpool } from '../types/InventorySpool.ts';
import type { SpoolUsage } from '../types/SpoolUsage.ts';
import type { UsageBucket } from '../types/UsageBucket.ts';

const NO_MODEL = 'Sin modelo';
const NO_SERIES = 'Sin serie';

export function effectiveGrams(usage: Pick<InventoryPrintUsage, 'gramsUsed' | 'estimatedGrams'>): number {
  return usage.gramsUsed ?? usage.estimatedGrams ?? 0;
}

export function spoolRemaining(spool: InventorySpool, usages: readonly InventoryPrintUsage[]): number {
  let used = 0;
  for (const usage of usages) if (usage.spoolId === spool.id) used += effectiveGrams(usage);
  return spool.initialGrams - used;
}

/** Cost of `grams` of filament from `spool`, or null when the spool has no price or no weight. */
export function costOf(grams: number, spool: Pick<InventorySpool, 'price' | 'initialGrams'> | undefined): number | null {
  if (!spool || spool.price === null || spool.initialGrams <= 0) return null;
  return (spool.price / spool.initialGrams) * grams;
}

interface Entry {
  usage: InventoryPrintUsage;
  grams: number;
  cost: number;
}

function addTo(map: Map<number | null, UsageBucket>, id: number | null, name: string, entry: Entry): void {
  const bucket = map.get(id) ?? { id, name, grams: 0, cost: 0, prints: 0 };
  bucket.grams += entry.grams;
  bucket.cost += entry.cost;
  bucket.prints += 1;
  map.set(id, bucket);
}

function sorted(map: Map<number | null, UsageBucket>): UsageBucket[] {
  return [...map.values()].sort((x, y) => y.grams - x.grams || x.name.localeCompare(y.name, 'es'));
}

function buildBlock(entries: readonly Entry[]): FilamentUsageBlock {
  const block: FilamentUsageBlock = {
    totalGrams: 0,
    totalCost: 0,
    prints: entries.length,
    gramsByResult: { ok: 0, partial: 0, failed: 0, pending: 0 },
    wastedGrams: 0,
    wastedCost: 0,
    byModel: [],
    bySeries: [],
  };
  const models = new Map<number | null, UsageBucket>();
  const series = new Map<number | null, UsageBucket>();
  for (const entry of entries) {
    const { usage, grams, cost } = entry;
    block.totalGrams += grams;
    block.totalCost += cost;
    block.gramsByResult[usage.result ?? 'pending'] += grams;
    if (usage.result === 'failed' || usage.result === 'partial') {
      block.wastedGrams += grams;
      block.wastedCost += cost;
    }
    addTo(models, usage.modelId, usage.modelName ?? NO_MODEL, entry);
    addTo(series, usage.seriesId, usage.seriesName ?? NO_SERIES, entry);
  }
  block.byModel = sorted(models);
  block.bySeries = sorted(series);
  return block;
}

/** Filament totals overall and per spool. Values are unrounded; round only when displaying. */
export function filamentUsage(spools: readonly InventorySpool[], usages: readonly InventoryPrintUsage[]): FilamentUsage {
  const byId = new Map(spools.map((spool) => [spool.id, spool]));
  const entries: Entry[] = usages.map((usage) => {
    const grams = effectiveGrams(usage);
    const spool = usage.spoolId === null ? undefined : byId.get(usage.spoolId);
    return { usage, grams, cost: costOf(grams, spool) ?? 0 };
  });

  const perSpool: SpoolUsage[] = spools.map((spool) => {
    const block = buildBlock(entries.filter((entry) => entry.usage.spoolId === spool.id));
    return {
      ...block,
      spoolId: spool.id,
      archived: spool.archived,
      initialGrams: spool.initialGrams,
      remainingGrams: spool.initialGrams - block.totalGrams,
      percentUsed: spool.initialGrams > 0 ? (block.totalGrams / spool.initialGrams) * 100 : 0,
    };
  });

  const unassigned = entries.filter((entry) => entry.usage.spoolId === null || !byId.has(entry.usage.spoolId));
  return {
    overall: buildBlock(entries),
    perSpool,
    unassignedGrams: unassigned.reduce((sum, entry) => sum + entry.grams, 0),
    unassignedPrints: unassigned.length,
  };
}
