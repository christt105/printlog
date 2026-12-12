import { describe, expect, it } from 'vitest';
import { costOf, effectiveGrams, filamentUsage, spoolRemaining } from '../shared/inventory/filament.ts';
import type { InventoryPrintUsage } from '../shared/types/InventoryPrintUsage.ts';
import type { InventorySpool } from '../shared/types/InventorySpool.ts';

const spool = (id: number, initialGrams = 1000, price: number | null = 20): InventorySpool => ({
  id,
  brand: 'Generic',
  material: 'PLA',
  color: 'Teal',
  initialGrams,
  price,
  archived: false,
});

let nextId = 1;
const use = (over: Partial<InventoryPrintUsage>): InventoryPrintUsage => ({
  printId: nextId++,
  spoolId: 1,
  startedAt: '2026-11-16T18:51:09',
  result: 'ok',
  gramsUsed: null,
  estimatedGrams: 10,
  modelId: null,
  modelName: null,
  seriesId: null,
  seriesName: null,
  ...over,
});

describe('effectiveGrams', () => {
  it('prefers measured grams, then the estimate, then zero', () => {
    expect(effectiveGrams({ gramsUsed: 5, estimatedGrams: 10 })).toBe(5);
    expect(effectiveGrams({ gramsUsed: 0, estimatedGrams: 10 })).toBe(0);
    expect(effectiveGrams({ gramsUsed: null, estimatedGrams: 10 })).toBe(10);
    expect(effectiveGrams({ gramsUsed: null, estimatedGrams: null })).toBe(0);
  });
});

describe('spoolRemaining and costOf', () => {
  it('subtracts only the prints of that spool', () => {
    const usages = [use({ spoolId: 1, gramsUsed: 100 }), use({ spoolId: 2, gramsUsed: 300 }), use({ spoolId: null })];
    expect(spoolRemaining(spool(1), usages)).toBe(900);
    expect(spoolRemaining(spool(3), usages)).toBe(1000);
  });

  it('computes cost proportionally and returns null without a price', () => {
    expect(costOf(50, spool(1, 1000, 20))).toBeCloseTo(1);
    expect(costOf(50, spool(1, 1000, null))).toBeNull();
    expect(costOf(50, undefined)).toBeNull();
  });
});

describe('filamentUsage', () => {
  const spools = [spool(1), spool(2, 500, null)];
  const usages = [
    use({ spoolId: 1, gramsUsed: 100, modelId: 7, modelName: 'Soporte', seriesId: 1, seriesName: 'Velocidad' }),
    use({ spoolId: 1, result: 'failed', estimatedGrams: 40, modelId: 7, modelName: 'Soporte', seriesId: 1, seriesName: 'Velocidad' }),
    use({ spoolId: 1, result: 'partial', estimatedGrams: 10, modelId: 8, modelName: 'Caja' }),
    use({ spoolId: 1, result: null, estimatedGrams: 5 }),
    use({ spoolId: 2, estimatedGrams: 25 }),
    use({ spoolId: null, estimatedGrams: 60 }),
  ];
  const usage = filamentUsage(spools, usages);

  it('totals a spool with results, waste and remaining', () => {
    const s1 = usage.perSpool[0];
    expect(s1.totalGrams).toBe(155);
    expect(s1.gramsByResult).toEqual({ ok: 100, partial: 10, failed: 40, pending: 5 });
    expect(s1.wastedGrams).toBe(50);
    expect(s1.remainingGrams).toBe(845);
    expect(s1.percentUsed).toBeCloseTo(15.5);
    expect(s1.totalCost).toBeCloseTo(3.1);
    expect(s1.wastedCost).toBeCloseTo(1);
    expect(s1.prints).toBe(4);
  });

  it('breaks down by model and series sorted descending with fallback buckets', () => {
    const s1 = usage.perSpool[0];
    expect(s1.byModel.map((b) => [b.name, b.grams, b.prints])).toEqual([
      ['Soporte', 140, 2],
      ['Caja', 10, 1],
      ['Sin modelo', 5, 1],
    ]);
    expect(s1.bySeries.map((b) => [b.name, b.grams])).toEqual([
      ['Velocidad', 140],
      ['Sin serie', 15],
    ]);
    expect(s1.byModel[0].id).toBe(7);
    expect(s1.byModel[2].id).toBeNull();
  });

  it('has zero cost without a price and tracks unassigned prints', () => {
    expect(usage.perSpool[1].totalCost).toBe(0);
    expect(usage.perSpool[1].remainingGrams).toBe(475);
    expect(usage.unassignedGrams).toBe(60);
    expect(usage.unassignedPrints).toBe(1);
  });

  it('overall includes every print', () => {
    expect(usage.overall.totalGrams).toBe(240);
    expect(usage.overall.prints).toBe(6);
    expect(usage.overall.totalCost).toBeCloseTo(3.1 + 0);
  });

  it('treats a missing spool reference as unassigned', () => {
    const result = filamentUsage([], [use({ spoolId: 99, estimatedGrams: 12 })]);
    expect(result.unassignedGrams).toBe(12);
    expect(result.perSpool).toEqual([]);
  });
});
