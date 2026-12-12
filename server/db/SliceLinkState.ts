import type { SliceRow } from './SliceRow.ts';

/** The slice fields the auto linker needs. */
export type SliceLinkState = Pick<SliceRow, 'id' | 'path' | 'file_name' | 'objects' | 'model_id' | 'model_link' | 'model_link_reason'>;
