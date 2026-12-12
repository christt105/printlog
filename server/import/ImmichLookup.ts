import type { ImmichClient } from '../immich/ImmichClient.ts';

/** The part of the Immich client the importer needs. */
export type ImmichLookup = Pick<ImmichClient, 'asset' | 'findByFileName' | 'findByLocalTime' | 'upload' | 'addToAlbum'>;
