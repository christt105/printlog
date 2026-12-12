import type { Stores } from '../db/Stores.ts';
import type { ImmichClient } from '../immich/ImmichClient.ts';

export interface RouteContext {
  stores: Stores;
  immich: ImmichClient | null;
}
