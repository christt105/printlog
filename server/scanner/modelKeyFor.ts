import { posix } from 'node:path';
import { MODEL_EXTENSIONS, VIEWABLE_EXTENSIONS } from '../../shared/modelFormats.ts';
import { fileStem } from './fileStem.ts';
import type { ModelKey } from './ModelKey.ts';

/**
 * The model a library-relative file belongs to, or null when it is not a model file.
 * Inside a folder model dir every model file belongs to its first-level folder; elsewhere each viewable file is its own model.
 */
export function modelKeyFor(path: string, modelDirs: string[], folderModelDirs: string[]): ModelKey | null {
  const ext = posix.extname(path).slice(1).toLowerCase();
  if (!MODEL_EXTENSIONS.has(ext)) return null;
  const dir = modelDirs.find((d) => path.startsWith(`${d}/`));
  if (dir === undefined) return null;
  const rest = path.slice(dir.length + 1);
  const slash = rest.indexOf('/');
  if (folderModelDirs.includes(dir) && slash > 0) {
    const folder = rest.slice(0, slash);
    return { folder: `${dir}/${folder}`, name: folder };
  }
  return VIEWABLE_EXTENSIONS.has(ext) ? { folder: path, name: fileStem(path) } : null;
}
