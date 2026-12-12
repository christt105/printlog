import { posix } from 'node:path';

/** File name without its last extension. */
export function fileStem(path: string): string {
  const base = posix.basename(path);
  const dot = base.lastIndexOf('.');
  return dot > 0 ? base.slice(0, dot) : base;
}
