import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readJpegDateTime } from '../server/photos/jpegExif.ts';

function ascii(value: string): Buffer {
  return Buffer.from(`${value}\0`, 'latin1');
}

function buildJpeg(little: boolean, tags: { original?: string; plain?: string }, withApp0 = true): Buffer {
  const w16 = (n: number) => {
    const b = Buffer.alloc(2);
    little ? b.writeUInt16LE(n) : b.writeUInt16BE(n);
    return b;
  };
  const w32 = (n: number) => {
    const b = Buffer.alloc(4);
    little ? b.writeUInt32LE(n) : b.writeUInt32BE(n);
    return b;
  };
  const entry = (tag: number, type: number, count: number, value: Buffer) =>
    Buffer.concat([w16(tag), w16(type), w32(count), value]);
  const header = Buffer.concat([Buffer.from(little ? 'II' : 'MM'), w16(0x2a), w32(8)]);
  const ifd0Entries = (plainOffset: number, exifOffset: number) => {
    const list: Buffer[] = [];
    if (tags.plain) list.push(entry(0x0132, 2, 20, w32(plainOffset)));
    if (tags.original) list.push(entry(0x8769, 4, 1, w32(exifOffset)));
    return list;
  };
  const count = (tags.plain ? 1 : 0) + (tags.original ? 1 : 0);
  const ifd0Len = 2 + count * 12 + 4;
  const exifIfdOffset = 8 + ifd0Len;
  const exifIfdLen = tags.original ? 2 + 12 + 4 : 0;
  const plainOffset = exifIfdOffset + exifIfdLen;
  const originalOffset = plainOffset + (tags.plain ? 20 : 0);
  const parts: Buffer[] = [header, w16(count), ...ifd0Entries(plainOffset, exifIfdOffset), w32(0)];
  if (tags.original) parts.push(w16(1), entry(0x9003, 2, 20, w32(originalOffset)), w32(0));
  if (tags.plain) parts.push(ascii(tags.plain));
  if (tags.original) parts.push(ascii(tags.original));
  const tiff = Buffer.concat(parts);
  const body = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff]);
  const len = Buffer.alloc(2);
  len.writeUInt16BE(body.length + 2);
  const app0 = withApp0 ? Buffer.from([0xff, 0xe0, 0x00, 0x04, 0x00, 0x00]) : Buffer.alloc(0);
  return Buffer.concat([Buffer.from([0xff, 0xd8]), app0, Buffer.from([0xff, 0xe1]), len, body, Buffer.from([0xff, 0xd9])]);
}

describe('readJpegDateTime', () => {
  for (const little of [true, false]) {
    const label = little ? 'little endian' : 'big endian';
    it(`reads DateTimeOriginal (${label})`, () => {
      const jpeg = buildJpeg(little, { original: '2026:11:27 18:48:02', plain: '2026:11:28 01:00:00' });
      expect(readJpegDateTime(jpeg)).toBe('2026-11-27T18:48:02');
    });
    it(`falls back to DateTime (${label})`, () => {
      expect(readJpegDateTime(buildJpeg(little, { plain: '2026:11:27 21:03:10' }))).toBe('2026-11-27T21:03:10');
    });
  }

  it('returns null without Exif, for zero dates and for non-JPEG data', () => {
    expect(readJpegDateTime(Buffer.from([0xff, 0xd8, 0xff, 0xd9]))).toBeNull();
    expect(readJpegDateTime(buildJpeg(true, { original: '0000:00:00 00:00:00' }))).toBeNull();
    expect(readJpegDateTime(Buffer.from('not a jpeg'))).toBeNull();
    expect(readJpegDateTime(Buffer.alloc(0))).toBeNull();
  });

  it('does not throw on truncated Exif', () => {
    const jpeg = buildJpeg(true, { original: '2026:11:27 18:48:02' });
    expect(readJpegDateTime(jpeg.subarray(0, 40))).toBeNull();
  });

  const dir = '/3d/31.04_Impresiones/2026-11-27 Soporte Mercusys MS105G';
  it.skipIf(!existsSync(dir))('reads real camera photos when the NAS is mounted', () => {
    const times = readdirSync(dir)
      .filter((f) => f.endsWith('.jpg'))
      .sort()
      .map((f) => readJpegDateTime(readFileSync(`${dir}/${f}`)));
    expect(times).toEqual(['2026-11-27T18:48:02', '2026-11-27T21:03:10']);
  });
});
