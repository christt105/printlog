import { describe, expect, it } from 'vitest';
import { topBuckets } from '../shared/inventory/topBuckets.ts';
import { weighSpool } from '../shared/inventory/weighing.ts';
import type { UsageBucket } from '../shared/types/UsageBucket.ts';

describe('weighSpool', () => {
  it('subtracts the empty spool and compares with the estimate', () => {
    expect(weighSpool(740, 200, 500)).toEqual({ realRemainingGrams: 540, differenceGrams: 40 });
    expect(weighSpool(600, 200, 500)).toEqual({ realRemainingGrams: 400, differenceGrams: -100 });
  });

  it('needs both weights and sane values', () => {
    expect(weighSpool(null, 200, 500)).toBeNull();
    expect(weighSpool(740, null, 500)).toBeNull();
    expect(weighSpool(Number.NaN, 200, 500)).toBeNull();
    expect(weighSpool(-1, 200, 500)).toBeNull();
  });

  it('allows a reading below the empty spool as a negative remainder', () => {
    expect(weighSpool(150, 200, 10)).toEqual({ realRemainingGrams: -50, differenceGrams: -60 });
  });
});

const bucket = (id: number, grams: number): UsageBucket => ({ id, name: `M${id}`, grams, cost: grams / 10, prints: 1 });

describe('topBuckets', () => {
  it('returns everything when within the limit', () => {
    const buckets = [bucket(1, 30), bucket(2, 20)];
    expect(topBuckets(buckets, 8)).toEqual(buckets);
  });

  it('folds the tail into Otros', () => {
    const buckets = [bucket(1, 50), bucket(2, 40), bucket(3, 30), bucket(4, 20)];
    const top = topBuckets(buckets, 2);
    expect(top.map((b) => b.name)).toEqual(['M1', 'M2', 'Otros']);
    expect(top[2]).toEqual({ id: null, name: 'Otros', grams: 50, cost: 5, prints: 2 });
  });
});
