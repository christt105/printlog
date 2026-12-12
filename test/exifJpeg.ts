/** A minimal JPEG carrying only an EXIF `DateTimeOriginal`, given as `YYYY:MM:DD HH:MM:SS`. */
export function jpegTakenAt(original: string): Buffer {
  const w16 = (n: number) => Buffer.from([n >> 8, n & 0xff]);
  const w32 = (n: number) => Buffer.from([n >>> 24, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff]);
  const entry = (tag: number, type: number, count: number, value: Buffer) => Buffer.concat([w16(tag), w16(type), w32(count), value]);
  const header = Buffer.concat([Buffer.from('MM'), w16(0x2a), w32(8)]);
  const ifd0 = Buffer.concat([w16(1), entry(0x8769, 4, 1, w32(26)), w32(0)]);
  const exifIfd = Buffer.concat([w16(1), entry(0x9003, 2, 20, w32(44)), w32(0)]);
  const tiff = Buffer.concat([header, ifd0, exifIfd, Buffer.from(`${original}\0`, 'latin1')]);
  const body = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff]);
  return Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe1]), w16(body.length + 2), body, Buffer.from([0xff, 0xd9])]);
}
