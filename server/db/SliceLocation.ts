import type { SliceRow } from './SliceRow.ts';

/** The slice fields the scanner compares against the library on every pass. */
export type SliceLocation = Pick<SliceRow, 'id' | 'hash' | 'path' | 'size' | 'mtime_ms' | 'missing_since'>;
