const TAG_DATE_TIME = 0x0132;
const TAG_EXIF_IFD = 0x8769;
const TAG_DATE_TIME_ORIGINAL = 0x9003;
const ASCII = 2;
const EXIF_HEADER = 'Exif\0\0';

interface Reader {
  buf: Buffer;
  base: number;
  little: boolean;
}

const u16 = (r: Reader, o: number) => (r.little ? r.buf.readUInt16LE(r.base + o) : r.buf.readUInt16BE(r.base + o));
const u32 = (r: Reader, o: number) => (r.little ? r.buf.readUInt32LE(r.base + o) : r.buf.readUInt32BE(r.base + o));

function toNaive(raw: string): string | null {
  const m = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/.exec(raw);
  if (!m || m[1] === '0000') return null;
  return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}`;
}

function readIfd(r: Reader, offset: number): Map<number, { type: number; count: number; valueAt: number }> {
  const entries = new Map<number, { type: number; count: number; valueAt: number }>();
  if (offset + 2 > r.buf.length - r.base) return entries;
  const n = u16(r, offset);
  for (let i = 0; i < n; i++) {
    const e = offset + 2 + i * 12;
    if (r.base + e + 12 > r.buf.length) break;
    entries.set(u16(r, e), { type: u16(r, e + 2), count: u32(r, e + 4), valueAt: e + 8 });
  }
  return entries;
}

function readAscii(r: Reader, entry: { type: number; count: number; valueAt: number }): string | null {
  if (entry.type !== ASCII || entry.count < 19) return null;
  const at = entry.count <= 4 ? entry.valueAt : u32(r, entry.valueAt);
  const start = r.base + at;
  if (start + entry.count > r.buf.length) return null;
  return r.buf.toString('latin1', start, start + entry.count).replace(/\0.*$/, '');
}

function findExif(buf: Buffer): { start: number; end: number } | null {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let pos = 2;
  while (pos + 4 <= buf.length && buf[pos] === 0xff) {
    const marker = buf[pos + 1];
    if (marker === 0xda || marker === 0xd9) return null;
    const length = buf.readUInt16BE(pos + 2);
    if (marker === 0xe1 && buf.toString('latin1', pos + 4, pos + 10) === EXIF_HEADER) {
      return { start: pos + 10, end: Math.min(buf.length, pos + 2 + length) };
    }
    pos += 2 + length;
  }
  return null;
}

/** Reads `DateTimeOriginal` (falling back to `DateTime`) from a JPEG as a naive local `YYYY-MM-DDTHH:MM:SS`, or null. */
export function readJpegDateTime(jpeg: Buffer): string | null {
  const exif = findExif(jpeg);
  if (!exif) return null;
  const tiff = jpeg.subarray(0, exif.end);
  const order = tiff.toString('latin1', exif.start, exif.start + 2);
  if (order !== 'II' && order !== 'MM') return null;
  const r: Reader = { buf: tiff, base: exif.start, little: order === 'II' };
  if (exif.start + 8 > tiff.length || u16(r, 2) !== 0x2a) return null;
  try {
    const ifd0 = readIfd(r, u32(r, 4));
    const pointer = ifd0.get(TAG_EXIF_IFD);
    if (pointer) {
      const sub = readIfd(r, u32(r, pointer.valueAt));
      const original = sub.get(TAG_DATE_TIME_ORIGINAL);
      const value = original && readAscii(r, original);
      const parsed = value ? toNaive(value) : null;
      if (parsed) return parsed;
    }
    const plain = ifd0.get(TAG_DATE_TIME);
    const value = plain && readAscii(r, plain);
    return value ? toNaive(value) : null;
  } catch {
    return null;
  }
}
