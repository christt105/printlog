import { describe, expect, it } from 'vitest';
import { DEFECT_IDS, defectLabel, isDefectId, isPrintResult, PRINT_RESULTS, resultLabel } from '../shared/vocab.ts';

describe('vocab', () => {
  it('lists results and defects from the contract', () => {
    expect(PRINT_RESULTS).toEqual(['ok', 'partial', 'failed']);
    expect(DEFECT_IDS).toHaveLength(16);
  });

  it('labels in Spanish without em dashes', () => {
    expect(resultLabel('partial')).toBe('A medias');
    expect(resultLabel(null)).toBe('Pendiente');
    expect(defectLabel('elephant_foot')).toBe('Pata de elefante');
    for (const id of DEFECT_IDS) expect(defectLabel(id)).not.toContain('\u2014');
  });

  it('guards unknown values', () => {
    expect(isPrintResult('ok')).toBe(true);
    expect(isPrintResult('toString')).toBe(false);
    expect(isPrintResult(null)).toBe(false);
    expect(isDefectId('stringing')).toBe(true);
    expect(isDefectId('nope')).toBe(false);
  });
});
