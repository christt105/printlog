import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { readJpegDateTime } from '../photos/jpegExif.ts';
import type { ImportContext } from './ImportContext.ts';
import type { PhotoResolution } from './PhotoResolution.ts';

async function assetTime(ctx: ImportContext, id: string): Promise<string | null> {
  return (await ctx.options.immich?.asset(id).then((a) => a.takenAt, () => null)) ?? null;
}

/** Finds the Immich asset of a note photo: photo map, then EXIF time, then file name, then (optionally) an upload. */
export async function resolvePhoto(ctx: ImportContext, folder: string | null, name: string): Promise<PhotoResolution> {
  const cached = ctx.photos.get(name);
  if (cached) return cached;
  const { immich, photoMap, uploadMissing, dryRun, libraryDir } = ctx.options;
  const path = folder === null ? null : join(libraryDir, folder, name);
  const buffer = path !== null && existsSync(path) ? readFileSync(path) : null;
  const exifTime = buffer === null ? null : readJpegDateTime(buffer);
  const notes: string[] = [];

  const result = await (async (): Promise<PhotoResolution> => {
    const mapped = photoMap?.[name];
    if (mapped) return { assetId: mapped, takenAt: (await assetTime(ctx, mapped)) ?? exifTime, how: 'photo map' };
    if (immich && exifTime) {
      const hits = await immich.findByLocalTime(exifTime, 2);
      if (hits.length === 1) return { assetId: hits[0]!.id, takenAt: hits[0]!.takenAt, how: `EXIF time ${exifTime}` };
      notes.push(`${hits.length} assets at EXIF time ${exifTime}`);
    }
    if (immich) {
      const hits = await immich.findByFileName(name);
      if (hits.length === 1) return { assetId: hits[0]!.id, takenAt: hits[0]!.takenAt, how: 'file name' };
      notes.push(`${hits.length} assets named like the file`);
    }
    if (uploadMissing && immich && buffer !== null && path !== null) {
      if (dryRun) return { assetId: null, takenAt: exifTime, how: 'would upload' };
      const modified = statSync(path).mtime;
      const id = await immich.upload(new File([buffer], name, { type: 'image/jpeg' }), modified);
      return { assetId: id, takenAt: (await assetTime(ctx, id)) ?? exifTime, how: 'uploaded' };
    }
    const reason = !immich ? 'Immich not configured' : buffer === null ? 'local file not found' : 'not uploading';
    return { assetId: null, takenAt: exifTime, how: `missing (${[...notes, reason].join('; ')})` };
  })();
  ctx.photos.set(name, result);
  return result;
}
