import { describe, expect, it } from 'vitest';
import { formatBytes, formatCost, formatGrams, formatLength, formatMm, formatNumber, formatTemp } from '../shared/format.ts';

describe('format', () => {
  it('uses Spanish decimals', () => {
    expect(formatNumber(0.2)).toBe('0,2');
    expect(formatNumber(12)).toBe('12');
    expect(formatNumber(1.236, 2)).toBe('1,24');
  });

  it('formats units', () => {
    expect(formatGrams(3.98)).toBe('4 g');
    expect(formatGrams(10.53)).toBe('10,5 g');
    expect(formatGrams(123.4)).toBe('123 g');
    expect(formatLength(1320)).toBe('1,32 m');
    expect(formatCost(0.454)).toBe('0,45 €');
    expect(formatTemp(210)).toBe('210 °C');
    expect(formatMm(0.2)).toBe('0,2 mm');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2 KB');
    expect(formatBytes(3.4 * 1024 * 1024)).toBe('3,4 MB');
  });
});
