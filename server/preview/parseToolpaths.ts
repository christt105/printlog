import type { Toolpaths } from './Toolpaths.ts';

/** Features that are not part of the model: start/end G-code, purge lines, skirts, brims, supports and towers. */
const NOT_MODEL = /custom|skirt|brim|support|prime|wipe|purge|tower/i;
const FEATURE = /^;\s*(?:TYPE|FEATURE):\s*(.*?)\s*$/i;
/** Longest straight piece an arc is split into, in radians. */
const ARC_STEP = Math.PI / 18;

const UNTYPED = 0;
const MODEL = 1;
const OTHER = 2;

/** Growable list of segments with the feature kind of each. */
class SegmentList {
  coords = new Float32Array(6 * 4096);
  tools = new Uint8Array(4096);
  kinds = new Uint8Array(4096);
  count = 0;

  push(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tool: number, kind: number): void {
    if (this.count === this.tools.length) {
      const coords = new Float32Array(this.coords.length * 2);
      coords.set(this.coords);
      this.coords = coords;
      const tools = new Uint8Array(this.tools.length * 2);
      tools.set(this.tools);
      this.tools = tools;
      const kinds = new Uint8Array(this.kinds.length * 2);
      kinds.set(this.kinds);
      this.kinds = kinds;
    }
    const o = this.count * 6;
    this.coords[o] = x0;
    this.coords[o + 1] = y0;
    this.coords[o + 2] = z0;
    this.coords[o + 3] = x1;
    this.coords[o + 4] = y1;
    this.coords[o + 5] = z1;
    this.tools[this.count] = tool;
    this.kinds[this.count] = kind;
    this.count++;
  }

  /** Segments of the given kinds, compacted. */
  select(keep: (kind: number) => boolean): Toolpaths {
    let n = 0;
    for (let i = 0; i < this.count; i++) if (keep(this.kinds[i]!)) n++;
    const segments = new Float32Array(n * 6);
    const tools = new Uint8Array(n);
    let j = 0;
    for (let i = 0; i < this.count; i++) {
      if (!keep(this.kinds[i]!)) continue;
      segments.set(this.coords.subarray(i * 6, i * 6 + 6), j * 6);
      tools[j] = this.tools[i]!;
      j++;
    }
    return { segments, tools, count: n };
  }
}

/** Reads the numeric words of a G-code line (comment already removed) into `words`, keyed by upper-case letter. */
function readWords(line: string, start: number, words: Map<string, number>): void {
  words.clear();
  const length = line.length;
  let i = start;
  while (i < length) {
    const code = line.charCodeAt(i);
    const letter = code >= 97 && code <= 122 ? code - 32 : code;
    if (letter < 65 || letter > 90) {
      i++;
      continue;
    }
    let j = i + 1;
    while (j < length && line.charCodeAt(j) === 32) j++;
    let k = j;
    while (k < length) {
      const c = line.charCodeAt(k);
      if ((c >= 48 && c <= 57) || c === 46 || c === 45 || c === 43) k++;
      else break;
    }
    if (k > j) {
      const value = Number(line.slice(j, k));
      if (Number.isFinite(value)) words.set(String.fromCharCode(letter), value);
    }
    i = k > j ? k : i + 1;
  }
}

/**
 * Extracts the extruding moves of a G-code file. G2/G3 arcs are split into short straight pieces.
 * When the slicer labels features (`;TYPE:` or `; FEATURE:`), only model features are kept, so purge lines,
 * skirts, brims, supports and prime towers are left out; everything extruded is kept when nothing would remain.
 */
export function parseToolpaths(text: string): Toolpaths {
  const list = new SegmentList();
  const words = new Map<string, number>();
  let x = 0;
  let y = 0;
  let z = 0;
  let e = 0;
  let relativeXyz = false;
  let relativeE = false;
  let scale = 1;
  let tool = 0;
  let kind = UNTYPED;

  let start = 0;
  const length = text.length;
  while (start < length) {
    let end = text.indexOf('\n', start);
    if (end === -1) end = length;
    const lineStart = start;
    start = end + 1;
    let at = lineStart;
    while (at < end && (text.charCodeAt(at) === 32 || text.charCodeAt(at) === 9)) at++;
    const first = text.charCodeAt(at);
    if (first === 59) {
      const feature = FEATURE.exec(text.slice(lineStart, end));
      if (feature) kind = NOT_MODEL.test(feature[1]!) ? OTHER : MODEL;
      continue;
    }
    if (first !== 71 && first !== 103 && first !== 77 && first !== 109 && first !== 84 && first !== 116) continue;

    let line = text.slice(lineStart, end);
    const comment = line.indexOf(';');
    if (comment !== -1) line = line.slice(0, comment);
    line = line.trim();
    const command = /^([GMT])(\d+)/i.exec(line);
    if (!command) continue;
    const letter = command[1]!.toUpperCase();
    const number = Number(command[2]);

    if (letter === 'T') {
      tool = Math.min(number, 255);
      continue;
    }
    if (letter === 'M') {
      if (number === 82) relativeE = false;
      else if (number === 83) relativeE = true;
      continue;
    }
    switch (number) {
      case 0:
      case 1:
      case 2:
      case 3: {
        readWords(line, command[0].length, words);
        const tx = words.has('X') ? words.get('X')! * scale + (relativeXyz ? x : 0) : x;
        const ty = words.has('Y') ? words.get('Y')! * scale + (relativeXyz ? y : 0) : y;
        const tz = words.has('Z') ? words.get('Z')! * scale + (relativeXyz ? z : 0) : z;
        let extruded = 0;
        if (words.has('E')) {
          const value = words.get('E')!;
          extruded = relativeE ? value : value - e;
          e = relativeE ? e + value : value;
        }
        const moved = tx !== x || ty !== y;
        if (extruded > 1e-6 && (moved || number >= 2)) {
          if (number >= 2 && (words.has('I') || words.has('J'))) {
            addArc(list, x, y, z, tx, ty, tz, (words.get('I') ?? 0) * scale, (words.get('J') ?? 0) * scale, number === 2, tool, kind);
          } else if (moved) list.push(x, y, z, tx, ty, tz, tool, kind);
        }
        x = tx;
        y = ty;
        z = tz;
        break;
      }
      case 20:
        scale = 25.4;
        break;
      case 21:
        scale = 1;
        break;
      case 28:
        readWords(line, command[0].length, words);
        if (!words.has('X') && !words.has('Y') && !words.has('Z')) x = y = z = 0;
        if (words.has('X')) x = 0;
        if (words.has('Y')) y = 0;
        if (words.has('Z')) z = 0;
        break;
      case 90:
        relativeXyz = false;
        break;
      case 91:
        relativeXyz = true;
        break;
      case 92:
        readWords(line, command[0].length, words);
        if (words.has('X')) x = words.get('X')! * scale;
        if (words.has('Y')) y = words.get('Y')! * scale;
        if (words.has('Z')) z = words.get('Z')! * scale;
        if (words.has('E')) e = words.get('E')!;
        break;
    }
  }

  let typed = false;
  for (let i = 0; i < list.count && !typed; i++) if (list.kinds[i] !== UNTYPED) typed = true;
  if (!typed) return list.select(() => true);
  const model = list.select((k) => k === MODEL);
  return model.count > 0 ? model : list.select(() => true);
}

function addArc(
  list: SegmentList,
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  i: number,
  j: number,
  clockwise: boolean,
  tool: number,
  kind: number,
): void {
  const cx = x0 + i;
  const cy = y0 + j;
  const radius = Math.hypot(i, j);
  const a0 = Math.atan2(y0 - cy, x0 - cx);
  const a1 = Math.atan2(y1 - cy, x1 - cx);
  let sweep = a1 - a0;
  if (clockwise && sweep >= 0) sweep -= 2 * Math.PI;
  if (!clockwise && sweep <= 0) sweep += 2 * Math.PI;
  const steps = Math.max(1, Math.ceil(Math.abs(sweep) / ARC_STEP));
  let px = x0;
  let py = y0;
  let pz = z0;
  for (let s = 1; s <= steps; s++) {
    const t = s / steps;
    const angle = a0 + sweep * t;
    const nx = s === steps ? x1 : cx + radius * Math.cos(angle);
    const ny = s === steps ? y1 : cy + radius * Math.sin(angle);
    const nz = z0 + (z1 - z0) * t;
    list.push(px, py, pz, nx, ny, nz, tool, kind);
    px = nx;
    py = ny;
    pz = nz;
  }
}
