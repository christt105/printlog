import type { Dirent } from 'node:fs';
import { readdir, stat } from 'node:fs/promises';
import { join, posix } from 'node:path';
import type { LibraryEntry } from './LibraryEntry.ts';
import type { LibraryWalk } from './LibraryWalk.ts';
import { modelKeyFor } from './modelKeyFor.ts';

/**
 * Walks the library recursively, skipping dot folders and files and symbolic links, and returns every G-code
 * and every model file inside the model dirs. Throws if the library root itself cannot be read.
 */
export async function walkLibrary(
  libraryDir: string,
  modelDirs: string[],
  folderModelDirs: string[],
  log: (message: string) => void = () => {},
): Promise<LibraryWalk> {
  const result: LibraryWalk = { gcodes: [], modelFiles: [], complete: true };
  const rootEntries = await readdir(libraryDir, { withFileTypes: true });

  async function visit(relDir: string, entries: Dirent[]): Promise<void> {
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const rel = relDir ? posix.join(relDir, entry.name) : entry.name;
      const abs = join(libraryDir, rel);
      if (entry.isDirectory()) {
        let children: Dirent[];
        try {
          children = await readdir(abs, { withFileTypes: true });
        } catch (err) {
          result.complete = false;
          log(`No se pudo leer ${rel}: ${(err as Error).message}`);
          continue;
        }
        await visit(rel, children);
        continue;
      }
      if (!entry.isFile()) continue;
      const ext = posix.extname(entry.name).slice(1).toLowerCase();
      const isGcode = ext === 'gcode';
      if (!isGcode && modelKeyFor(rel, modelDirs, folderModelDirs) === null) continue;
      let info;
      try {
        info = await stat(abs);
      } catch (err) {
        result.complete = false;
        log(`No se pudo leer ${rel}: ${(err as Error).message}`);
        continue;
      }
      const item: LibraryEntry = { path: rel, absPath: abs, size: info.size, mtimeMs: Math.trunc(info.mtimeMs), ext };
      (isGcode ? result.gcodes : result.modelFiles).push(item);
    }
  }

  await visit('', rootEntries);
  return result;
}
