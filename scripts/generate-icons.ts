import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

type Rgb = [number, number, number];
type Shape =
  | { kind: 'rect'; x: number; y: number; w: number; h: number; r: number; color: Rgb; alpha: number }
  | { kind: 'polygon'; points: [number, number][]; color: Rgb; alpha: number };

const ACCENT: Rgb = [0xe0, 0x70, 0x3a];
const PAPER: Rgb = [0xfb, 0xfa, 0xf8];
const SAMPLES = 4;

/** Foreground of the icon on a 512 grid, the same shapes as `web/public/icon.svg`. */
const FOREGROUND: Shape[] = [
  { kind: 'rect', x: 246, y: 100, w: 20, h: 60, r: 6, color: PAPER, alpha: 0.8 },
  {
    kind: 'polygon',
    points: [
      [196, 156],
      [316, 156],
      [316, 212],
      [286, 212],
      [256, 250],
      [226, 212],
      [196, 212],
    ],
    color: PAPER,
    alpha: 1,
  },
  { kind: 'rect', x: 196, y: 280, w: 120, h: 36, r: 10, color: PAPER, alpha: 0.8 },
  { kind: 'rect', x: 166, y: 328, w: 180, h: 36, r: 10, color: PAPER, alpha: 0.9 },
  { kind: 'rect', x: 136, y: 376, w: 240, h: 36, r: 10, color: PAPER, alpha: 1 },
];

function inside(shape: Shape, x: number, y: number): boolean {
  if (shape.kind === 'rect') {
    if (x < shape.x || x > shape.x + shape.w || y < shape.y || y > shape.y + shape.h) return false;
    const cx = Math.min(Math.max(x, shape.x + shape.r), shape.x + shape.w - shape.r);
    const cy = Math.min(Math.max(y, shape.y + shape.r), shape.y + shape.h - shape.r);
    return (x - cx) ** 2 + (y - cy) ** 2 <= shape.r ** 2;
  }
  let hit = false;
  const pts = shape.points;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i]!;
    const [xj, yj] = pts[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

function render(size: number, maskable: boolean): Buffer {
  const scale = 512 / size;
  const contentScale = maskable ? 0.78 : 1;
  const background: Shape = maskable
    ? { kind: 'rect', x: 0, y: 0, w: 512, h: 512, r: 0, color: ACCENT, alpha: 1 }
    : { kind: 'rect', x: 0, y: 0, w: 512, h: 512, r: 112, color: ACCENT, alpha: 1 };
  const rgba = Buffer.alloc(size * size * 4);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < SAMPLES; sy++) {
        for (let sx = 0; sx < SAMPLES; sx++) {
          const x = (px + (sx + 0.5) / SAMPLES) * scale;
          const y = (py + (sy + 0.5) / SAMPLES) * scale;
          if (!inside(background, x, y)) continue;
          let color: Rgb = background.color;
          const fx = 256 + (x - 256) / contentScale;
          const fy = 256 + (y - 256) / contentScale;
          for (const shape of FOREGROUND) {
            if (!inside(shape, fx, fy)) continue;
            color = color.map((c, i) => c + (shape.color[i]! - c) * shape.alpha) as Rgb;
          }
          r += color[0];
          g += color[1];
          b += color[2];
          a += 1;
        }
      }
      const offset = (py * size + px) * 4;
      if (a > 0) {
        rgba[offset] = Math.round(r / a);
        rgba[offset + 1] = Math.round(g / a);
        rgba[offset + 2] = Math.round(b / a);
      }
      rgba[offset + 3] = Math.round((a / SAMPLES ** 2) * 255);
    }
  }
  return encodePng(size, rgba);
}

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

function encodePng(size: number, rgba: Buffer): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.writeUInt8(8, 8);
  header.writeUInt8(6, 9);
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const out = new URL('../web/public/', import.meta.url);
writeFileSync(new URL('icon-192.png', out), render(192, false));
writeFileSync(new URL('icon-512.png', out), render(512, false));
writeFileSync(new URL('icon-maskable-512.png', out), render(512, true));
console.log('Iconos generados en web/public');
