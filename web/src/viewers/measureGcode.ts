import { GcodeExtent } from './GcodeExtent.ts';

const MOVE = /^G[01]\s/;
const AXIS = /([XYZE])(-?\d*\.?\d+)/g;

/**
 * Measures the diagonal of the bounding box of extruding moves in G-code text, or null when there are none.
 * Moves on the first extruding layer are ignored when higher layers exist, so purge lines do not widen the box.
 */
export function measureGcode(text: string): number | null {
  let x = 0;
  let y = 0;
  let z = 0;
  let firstZ: number | null = null;
  const all = new GcodeExtent();
  const upper = new GcodeExtent();
  for (const line of text.split('\n')) {
    if (!MOVE.test(line)) {
      continue;
    }
    let extrudes = false;
    for (const [, axis, raw] of line.split(';')[0]!.matchAll(AXIS)) {
      const value = Number(raw);
      if (axis === 'X') x = value;
      else if (axis === 'Y') y = value;
      else if (axis === 'Z') z = value;
      else if (value > 0) extrudes = true;
    }
    if (extrudes) {
      firstZ ??= z;
      all.add(x, y, z);
      if (z > firstZ + 0.001) {
        upper.add(x, y, z);
      }
    }
  }
  const chosen = upper.found ? upper : all;
  return chosen.found ? chosen.diagonal() : null;
}
