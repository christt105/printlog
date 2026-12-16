import { inflateSync } from 'node:zlib';

/** Decodes the 8-bit RGBA PNGs printlog writes (filters None and Up only) back to pixels. */
export function decodePng(png: Uint8Array): { width: number; height: number; rgba: Uint8Array } {
  const buffer = Buffer.from(png);
  let offset = 8;
  let width = 0;
  let height = 0;
  const data: Buffer[] = [];
  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('latin1', offset + 4, offset + 8);
    const body = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      if (body[8] !== 8 || body[9] !== 6) throw new Error('Not 8-bit RGBA');
    } else if (type === 'IDAT') data.push(body);
    offset += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(data));
  const stride = width * 4;
  const rgba = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let i = 0; i < stride; i++) {
      const value = raw[y * (stride + 1) + 1 + i]!;
      if (filter === 0) rgba[y * stride + i] = value;
      else if (filter === 2) rgba[y * stride + i] = (value + (y > 0 ? rgba[(y - 1) * stride + i]! : 0)) & 0xff;
      else throw new Error(`Unexpected filter ${filter}`);
    }
  }
  return { width, height, rgba };
}
