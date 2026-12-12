import { describe, expect, it } from 'vitest';
import { measureGcode } from '../web/src/viewers/measureGcode.ts';

describe('measureGcode', () => {
  it('returns null without extruding moves', () => {
    expect(measureGcode('G1 X10 Y10 F3000\nG0 Z5')).toBeNull();
  });

  it('measures the bounding box diagonal of extruding moves', () => {
    const text = ['G1 Z0.2', 'G1 X10 Y10 E1', 'G1 X40 Y10 E2', 'G1 Z20', 'G1 X10 Y50 E3 ; comment X900'].join('\n');
    expect(measureGcode(text)).toBeCloseTo(Math.hypot(30, 40, 20));
  });

  it('ignores the first layer when higher layers exist', () => {
    const text = ['G1 Z0.2', 'G1 X0 Y0 E1', 'G1 X200 Y0 E2', 'G1 Z0.4', 'G1 X10 Y10 E3', 'G1 X20 Y10 E4'].join('\n');
    expect(measureGcode(text)).toBeCloseTo(Math.hypot(10, 0, 0.4));
  });
});
