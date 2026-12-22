import { describe, expect, it } from 'vitest';
import { encodePng } from '../server/preview/encodePng.ts';
import { isOpenPart } from '../server/preview/isOpenPart.ts';
import { parseToolpaths } from '../server/preview/parseToolpaths.ts';
import { renderGcodePreview } from '../server/preview/renderGcodePreview.ts';
import { renderToolpaths } from '../server/preview/renderToolpaths.ts';
import type { Toolpaths } from '../server/preview/Toolpaths.ts';
import { decodePng } from './decodePng.ts';
import { cubeGcode } from './library.ts';

const segments = (paths: Toolpaths) =>
  Array.from({ length: paths.count }, (_, i) => [...paths.segments.subarray(i * 6, i * 6 + 6)].map((v) => Math.round(v * 1000) / 1000));

describe('parseToolpaths', () => {
  it('keeps extruding moves in absolute extrusion, skipping travels, retractions and G92 resets', () => {
    const paths = parseToolpaths(
      ['M82', 'G92 E0', 'G0 X10 Y10 Z0.2', 'G1 X20 Y10 E1', 'G1 E0.2 ; retract', 'G0 X30 Y30', 'G1 E1', 'G1 X30 Y40 E2', 'G92 E0', 'G1 X40 Y40 E0.5', 'G1 X50 Y40 E0.5'].join('\n'),
    );
    expect(segments(paths)).toEqual([
      [10, 10, 0.2, 20, 10, 0.2],
      [30, 30, 0.2, 30, 40, 0.2],
      [30, 40, 0.2, 40, 40, 0.2],
    ]);
  });

  it('reads relative extrusion, relative positioning, inches, lower case and inline comments', () => {
    const paths = parseToolpaths(['M83', 'g1 x1 y1 z0.2', 'G1 X2 Y1 E0.1 ; wall', 'G1 X2 Y1 E0.1', 'G91', 'G1 X1 E0.1', 'G90', 'G20', 'G1 X1 Y1 E0.1'].join('\n'));
    expect(segments(paths)).toEqual([
      [1, 1, 0.2, 2, 1, 0.2],
      [2, 1, 0.2, 3, 1, 0.2],
      [3, 1, 0.2, 25.4, 25.4, 0.2],
    ]);
  });

  it('splits arcs into short pieces on the circle', () => {
    const paths = parseToolpaths(['M83', 'G0 X10 Y0 Z0.2', 'G3 X-10 Y0 I-10 J0 E1', 'G2 X10 Y0 I10 J0 E1'].join('\n'));
    expect(paths.count).toBe(36);
    for (let i = 0; i < paths.count * 2; i++) {
      expect(Math.hypot(paths.segments[i * 3]!, paths.segments[i * 3 + 1]!)).toBeCloseTo(10, 3);
    }
    // Counter-clockwise from (10, 0) passes over the top, clockwise back from (-10, 0) too.
    expect(paths.segments[4]).toBeGreaterThan(0);
    expect(paths.segments[18 * 6 + 4]).toBeGreaterThan(0);
  });

  it('leaves out start G-code, skirts and supports when features are labelled', () => {
    const paths = parseToolpaths(
      [
        'M83',
        'G1 X0 Y0 Z0.2',
        'G1 X100 Y0 E5 ; purge before any label',
        ';TYPE:SKIRT',
        'G1 X100 Y100 E1',
        '; FEATURE: Outer wall',
        'G1 X10 Y10',
        'G1 X20 Y10 E1',
        ';TYPE:Support',
        'G1 X20 Y20 E1',
        ';TYPE:WALL-INNER',
        'T1',
        'G1 X30 Y20 E1',
        ';TYPE:Custom',
        'G1 X0 Y0 E1',
      ].join('\n'),
    );
    expect(segments(paths)).toEqual([
      [10, 10, 0.2, 20, 10, 0.2],
      [20, 20, 0.2, 30, 20, 0.2],
    ]);
    expect([...paths.tools]).toEqual([0, 1]);
  });

  it('keeps everything when no model feature is labelled', () => {
    expect(parseToolpaths(['M83', ';TYPE:Skirt', 'G1 X10 E1'].join('\n')).count).toBe(1);
    expect(parseToolpaths(['M83', 'G1 X10 E1', 'G1 X20 E1'].join('\n')).count).toBe(2);
    expect(parseToolpaths('; nothing here\nM104 S200\n').count).toBe(0);
  });
});

describe('isOpenPart', () => {
  it('is true in spiral vase mode, whatever the slicer calls it', () => {
    expect(isOpenPart({ spiral_mode: '1', top_shell_layers: '0', bottom_shell_layers: '3' })).toBe(true);
    expect(isOpenPart({ spiral_vase: '1' })).toBe(true);
  });

  it('is true without top layers only when there is no infill either', () => {
    expect(isOpenPart({ spiral_mode: '0', top_shell_layers: '0', sparse_infill_density: '0%' })).toBe(true);
    expect(isOpenPart({ top_solid_layers: '0', fill_density: '0%' })).toBe(true);
    expect(isOpenPart({ top_shell_layers: '0', sparse_infill_density: '15%' })).toBe(false);
    expect(isOpenPart({ top_shell_layers: '0' })).toBe(false);
  });

  it('is false for closed parts, a missing bottom and unknown settings', () => {
    expect(isOpenPart({ spiral_mode: '0', top_shell_layers: '5', bottom_shell_layers: '3', sparse_infill_density: '0%' })).toBe(false);
    expect(isOpenPart({ spiral_mode: '0', top_shell_layers: '5', bottom_shell_layers: '0', sparse_infill_density: '0%' })).toBe(false);
    expect(isOpenPart({})).toBe(false);
  });
});

describe('renderToolpaths', () => {
  const pixel = (image: ReturnType<typeof decodePng>, x: number, y: number) => [...image.rgba.subarray((y * image.width + x) * 4, (y * image.width + x) * 4 + 4)];

  it('draws the model fitted to a square PNG with a transparent background in the filament colour', () => {
    const thumbnail = renderGcodePreview(cubeGcode({ color: '#FF0000' }), { filament_colour: '#FF0000' }, 0.4)!;
    expect(thumbnail).toMatchObject({ width: 400, height: 400 });
    const image = decodePng(thumbnail.png);
    expect(image).toMatchObject({ width: 400, height: 400 });
    expect(pixel(image, 0, 0)[3]).toBe(0);
    expect(pixel(image, 399, 399)[3]).toBe(0);

    let opaque = 0;
    let left = 400;
    let right = 0;
    let top = 400;
    let bottom = 0;
    for (let y = 0; y < 400; y++) {
      for (let x = 0; x < 400; x++) {
        const [r, g, b, a] = pixel(image, x, y);
        if (a! < 255) continue;
        opaque++;
        expect(r).toBeGreaterThanOrEqual(g!);
        expect(g! - b!).toBeLessThan(40);
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
    expect(opaque).toBeGreaterThan(1000);
    // The purge line in the start G-code is left out, so the cube fills the picture.
    expect(Math.max(right - left, bottom - top)).toBeGreaterThan(330);
  });

  it('shows the opening and the inside of the far wall of a thin ring', () => {
    const lines = ['M83', ';TYPE:Outer wall', 'G0 X30 Y0 Z0.2'];
    for (let layer = 0; layer < 20; layer++) {
      const z = (layer + 1) * 0.2;
      lines.push(`G3 X-30 Y0 Z${z.toFixed(2)} I-30 J0 E1`, `G3 X30 Y0 Z${(z + 0.1).toFixed(2)} I30 J0 E1`);
    }
    const image = decodePng(renderGcodePreview(lines.join('\n'), { spiral_mode: '1' }, 0.4)!.png);
    const runs: number[][] = [];
    for (let y = 0; y < 400; y++) {
      if (pixel(image, 200, y)[3] === 0) continue;
      const last = runs.at(-1);
      if (last && last[1] === y - 1) last[1] = y;
      else runs.push([y, y]);
    }
    expect(runs).toHaveLength(2);
    const [far, near] = runs as [number[], number[]];
    expect(far[1]! - far[0]!).toBeGreaterThan(10);
    expect(near[1]! - near[0]!).toBeGreaterThan(10);
    expect(near[0]! - far[1]!).toBeGreaterThan(100);
  });

  it('uses the fallback colour without a filament colour and returns null with nothing to draw', () => {
    const image = decodePng(renderGcodePreview(cubeGcode(), {}, null)!.png);
    const opaque: Uint8Array[] = [];
    for (let i = 0; i < image.rgba.length; i += 4) if (image.rgba[i + 3] === 255) opaque.push(image.rgba.subarray(i, i + 3));
    const [r, g, b] = [0, 1, 2].map((c) => opaque.reduce((sum, p) => sum + p[c]!, 0) / opaque.length);
    expect(r).toBeGreaterThan(g!);
    expect(g).toBeGreaterThan(b!);

    expect(renderToolpaths({ segments: new Float32Array(), tools: new Uint8Array(), count: 0 })).toBeNull();
    expect(renderGcodePreview('M104 S200\n', {}, null)).toBeNull();
  });

  it('encodes PNGs that decode back to the same pixels', () => {
    const rgba = Uint8Array.from({ length: 3 * 2 * 4 }, (_, i) => (i * 37) % 256);
    const png = encodePng(3, 2, rgba);
    expect([...png.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(decodePng(png)).toEqual({ width: 3, height: 2, rgba });
  });
});
