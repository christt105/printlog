import type { GcodeThumbnail } from '../gcode/GcodeThumbnail.ts';
import { encodePng } from './encodePng.ts';
import type { Toolpaths } from './Toolpaths.ts';

export interface RenderOptions {
  /** Width and height of the square PNG in pixels. */
  size?: number;
  /** Filament colour per tool as `#RRGGBB`; tools without one use `fallbackColor`. */
  colors?: (string | null)[];
  fallbackColor?: string;
  /** Width of an extruded line in millimetres, usually the nozzle diameter. */
  lineWidth?: number;
}

/** Samples per output pixel along each axis, for antialiasing. */
const SUPERSAMPLE = 2;
/** Empty border around the model, as a fraction of the image. */
const MARGIN = 0.04;
/** The camera turns around the model this much from straight in front... */
const AZIMUTH = (-35 * Math.PI) / 180;
/** ...and looks down at it from this height above the bed plane. */
const ELEVATION = (35 * Math.PI) / 180;
/** Direction towards the light in view space: x right, y down, z away from the camera. */
const LIGHT = normalize([-0.45, -0.65, -0.62]);
const HALF = normalize([LIGHT[0], LIGHT[1], LIGHT[2] - 1]);
/** A weaker light from the other side keeps faces turned away from the main one readable. */
const FILL = normalize([0.8, -0.2, -0.55]);
const AMBIENT = 0.3;
const DIFFUSE = 0.72;
const FILL_DIFFUSE = 0.25;
const SPECULAR = 0.18;

function normalize([x, y, z]: number[]): [number, number, number] {
  const length = Math.hypot(x!, y!, z!);
  return [x! / length, y! / length, z! / length];
}

function parseColor(color: string | null | undefined): [number, number, number] | null {
  const match = /^#?([0-9a-f]{6})(?:[0-9a-f]{2})?$/i.exec(color?.trim() ?? '');
  if (!match) return null;
  const value = Number.parseInt(match[1]!, 16);
  return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}

/**
 * Draws toolpaths as solid extruded lines seen from above and to one side, the way slicers picture a plate, and
 * returns the picture as a square PNG with a transparent background, the model fitted to it. Null when there is
 * nothing to draw. Lines are rasterised with a depth buffer and shaded from normals taken from that buffer.
 */
export function renderToolpaths(paths: Toolpaths, options: RenderOptions = {}): GcodeThumbnail | null {
  if (paths.count === 0) return null;
  const size = options.size ?? 400;
  const lineWidth = options.lineWidth && options.lineWidth > 0 ? options.lineWidth : 0.4;
  const fallback = parseColor(options.fallbackColor) ?? [224, 112, 58];
  const palette = Array.from({ length: 256 }, (_, i) => parseColor(options.colors?.[i]) ?? fallback);

  const cosA = Math.cos(AZIMUTH);
  const sinA = Math.sin(AZIMUTH);
  const cosE = Math.cos(ELEVATION);
  const sinE = Math.sin(ELEVATION);
  const { segments, count } = paths;

  // View coordinates per endpoint: screen x, screen up, depth away from the camera (all in mm).
  const view = new Float32Array(count * 6);
  let minX = Infinity;
  let maxX = -Infinity;
  let minU = Infinity;
  let maxU = -Infinity;
  for (let i = 0; i < count * 2; i++) {
    const x = segments[i * 3]!;
    const y = segments[i * 3 + 1]!;
    const z = segments[i * 3 + 2]!;
    const rx = x * cosA - y * sinA;
    const ry = x * sinA + y * cosA;
    const sx = rx;
    const su = z * cosE + ry * sinE;
    view[i * 3] = sx;
    view[i * 3 + 1] = su;
    view[i * 3 + 2] = ry * cosE - z * sinE;
    if (sx < minX) minX = sx;
    if (sx > maxX) maxX = sx;
    if (su < minU) minU = su;
    if (su > maxU) maxU = su;
  }

  const res = size * SUPERSAMPLE;
  const extent = Math.max(maxX - minX, maxU - minU) + lineWidth;
  const scale = (res * (1 - 2 * MARGIN)) / extent; // pixels per mm
  const centerX = (minX + maxX) / 2;
  const centerU = (minU + maxU) / 2;
  const radius = Math.max(0.8, (lineWidth / 2) * scale);
  const radiusMm = radius / scale;

  const depth = new Float32Array(res * res).fill(Infinity);
  const tool = new Uint8Array(res * res);

  for (let s = 0; s < count; s++) {
    const o = s * 6;
    const x0 = (view[o]! - centerX) * scale + res / 2;
    const y0 = res / 2 - (view[o + 1]! - centerU) * scale;
    const d0 = view[o + 2]!;
    const x1 = (view[o + 3]! - centerX) * scale + res / 2;
    const y1 = res / 2 - (view[o + 4]! - centerU) * scale;
    const d1 = view[o + 5]!;
    drawLine(depth, tool, res, x0, y0, d0, x1, y1, d1, radius, radiusMm, paths.tools[s]!);
  }

  const rgba = shade(depth, tool, res, scale, palette);
  return { width: size, height: size, png: encodePng(size, size, downsample(rgba, res, SUPERSAMPLE)) };
}

/** Draws a round-capped line of the given pixel radius, with a rounded bead profile in depth. */
function drawLine(
  depth: Float32Array,
  tool: Uint8Array,
  res: number,
  x0: number,
  y0: number,
  d0: number,
  x1: number,
  y1: number,
  d1: number,
  radius: number,
  radiusMm: number,
  toolIndex: number,
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const length2 = dx * dx + dy * dy;
  const r2 = radius * radius;
  const top = Math.max(0, Math.floor(Math.min(y0, y1) - radius));
  const bottom = Math.min(res - 1, Math.ceil(Math.max(y0, y1) + radius));
  const minX = Math.min(x0, x1) - radius;
  const maxX = Math.max(x0, x1) + radius;

  for (let py = top; py <= bottom; py++) {
    const cy = py + 0.5;
    // Columns where this row can touch the line: inside the band |distance to the infinite line| <= radius.
    let from = minX;
    let to = maxX;
    if (length2 > 1e-9 && Math.abs(dy) > 1e-9) {
      const length = Math.sqrt(length2);
      // Distance to the infinite line is |(cx - x0) * dy - (cy - y0) * dx| / length, linear in cx.
      const base = (cy - y0) * dx;
      const a = (base - radius * length) / dy + x0;
      const b = (base + radius * length) / dy + x0;
      from = Math.max(from, Math.min(a, b));
      to = Math.min(to, Math.max(a, b));
    }
    const left = Math.max(0, Math.floor(from - 0.5));
    const right = Math.min(res - 1, Math.ceil(to - 0.5));
    const row = py * res;
    for (let px = left; px <= right; px++) {
      const cx = px + 0.5;
      let t = length2 > 1e-9 ? ((cx - x0) * dx + (cy - y0) * dy) / length2 : 0;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
      const ex = cx - (x0 + dx * t);
      const ey = cy - (y0 + dy * t);
      const dist2 = ex * ex + ey * ey;
      if (dist2 > r2) continue;
      const d = d0 + (d1 - d0) * t - radiusMm * Math.sqrt(1 - dist2 / r2);
      const index = row + px;
      if (d < depth[index]!) {
        depth[index] = d;
        tool[index] = toolIndex;
      }
    }
  }
}

/** Lights every covered sample from normals estimated from the depth buffer. Alpha 0 marks empty samples. */
function shade(depth: Float32Array, tool: Uint8Array, res: number, scale: number, palette: [number, number, number][]): Uint8Array {
  const rgba = new Uint8Array(res * res * 4);
  const pixelMm = 1 / scale;
  // Depth jumps bigger than this between neighbours are silhouettes, not slopes.
  const jump = pixelMm * 6;
  for (let y = 0; y < res; y++) {
    for (let x = 0; x < res; x++) {
      const i = y * res + x;
      const d = depth[i]!;
      if (d === Infinity) continue;
      let edge = false;
      const slope = (a: number, b: number): number => {
        const okA = a !== Infinity && Math.abs(a - d) < jump;
        const okB = b !== Infinity && Math.abs(b - d) < jump;
        if (!okA || !okB) edge = true;
        if (okA && okB) return (b - a) / (2 * pixelMm);
        if (okA) return (d - a) / pixelMm;
        if (okB) return (b - d) / pixelMm;
        return 0;
      };
      const gx = slope(x > 0 ? depth[i - 1]! : Infinity, x < res - 1 ? depth[i + 1]! : Infinity);
      const gy = slope(y > 0 ? depth[i - res]! : Infinity, y < res - 1 ? depth[i + res]! : Infinity);
      const [nx, ny, nz] = normalize([gx, gy, -1]);
      const diffuse = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
      const fill = Math.max(0, nx * FILL[0] + ny * FILL[1] + nz * FILL[2]);
      const specular = Math.max(0, nx * HALF[0] + ny * HALF[1] + nz * HALF[2]) ** 24;
      const light = (AMBIENT + DIFFUSE * diffuse + FILL_DIFFUSE * fill) * (edge ? 0.7 : 1);
      const [r, g, b] = palette[tool[i]!]!;
      const highlight = SPECULAR * specular * 255;
      rgba[i * 4] = Math.min(255, r * light + highlight);
      rgba[i * 4 + 1] = Math.min(255, g * light + highlight);
      rgba[i * 4 + 2] = Math.min(255, b * light + highlight);
      rgba[i * 4 + 3] = 255;
    }
  }
  return rgba;
}

/** Averages `factor`×`factor` blocks, weighting colour by coverage so edges blend into transparency. */
function downsample(rgba: Uint8Array, res: number, factor: number): Uint8Array {
  const size = res / factor;
  const out = new Uint8Array(size * size * 4);
  const samples = factor * factor;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let covered = 0;
      for (let sy = 0; sy < factor; sy++) {
        for (let sx = 0; sx < factor; sx++) {
          const i = ((y * factor + sy) * res + x * factor + sx) * 4;
          if (rgba[i + 3] === 0) continue;
          r += rgba[i]!;
          g += rgba[i + 1]!;
          b += rgba[i + 2]!;
          covered++;
        }
      }
      if (covered === 0) continue;
      const o = (y * size + x) * 4;
      out[o] = Math.round(r / covered);
      out[o + 1] = Math.round(g / covered);
      out[o + 2] = Math.round(b / covered);
      out[o + 3] = Math.round((255 * covered) / samples);
    }
  }
  return out;
}
