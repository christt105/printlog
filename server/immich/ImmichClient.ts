import type { ImmichAsset } from '../../shared/types/ImmichAsset.ts';
import { ImmichError } from './ImmichError.ts';
import { addSecondsNaive, naiveToMs, normalizeLocal } from '../photos/naiveLocal.ts';

interface AssetDto {
  id: string;
  originalFileName: string;
  localDateTime: string;
  fileCreatedAt: string;
}

interface SearchResult {
  assets: { items: AssetDto[]; nextPage: string | null };
}

const PAGE_SIZE = 200;
const MAX_PAGES = 100;

export class ImmichClient {
  private albumId: string | null = null;
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly albumName: string;
  private readonly albumDisabled: boolean;

  /** With `albumDisabled` the client never creates or changes albums, so a test server leaves Immich untouched. */
  constructor(baseUrl: string, apiKey: string, albumName = 'Impresiones 3D', albumDisabled = false) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.apiKey = apiKey;
    this.albumName = albumName;
    this.albumDisabled = albumDisabled;
  }

  private async request(path: string, init: RequestInit = {}): Promise<Response> {
    const headers = new Headers(init.headers);
    headers.set('x-api-key', this.apiKey);
    const response = await fetch(`${this.baseUrl}/api${path}`, { ...init, headers });
    if (!response.ok) {
      const body = await response.text().catch(() => '');
      let message = body;
      try {
        message = JSON.parse(body).message ?? body;
      } catch {}
      throw new ImmichError(response.status, `Immich ${response.status}: ${message || response.statusText}`);
    }
    return response;
  }

  private async json<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    if (init.body && !(init.body instanceof FormData)) headers.set('content-type', 'application/json');
    return (await this.request(path, { ...init, headers })).json() as Promise<T>;
  }

  /** Images taken between two naive local datetimes (inclusive), oldest first, across all result pages. */
  async searchByLocalRange(from: string, to: string): Promise<ImmichAsset[]> {
    const takenAfter = new Date(from).toISOString();
    const takenBefore = new Date(to).toISOString();
    const assets: ImmichAsset[] = [];
    let page: number | null = 1;
    for (let i = 0; page !== null && i < MAX_PAGES; i++) {
      const result: SearchResult = await this.json<SearchResult>('/search/metadata', {
        method: 'POST',
        body: JSON.stringify({ takenAfter, takenBefore, type: 'IMAGE', order: 'asc', page, size: PAGE_SIZE }),
      });
      assets.push(...result.assets.items.map(toAsset));
      page = result.assets.nextPage ? Number(result.assets.nextPage) : null;
    }
    return assets;
  }

  async asset(id: string): Promise<ImmichAsset> {
    return toAsset(await this.json<AssetDto>(`/assets/${encodeURIComponent(id)}`));
  }

  async findByFileName(fileName: string): Promise<ImmichAsset[]> {
    const result = await this.json<SearchResult>('/search/metadata', {
      method: 'POST',
      body: JSON.stringify({ originalFileName: fileName, size: 10 }),
    });
    return result.assets.items.filter((a) => a.originalFileName === fileName).map(toAsset);
  }

  /** Assets whose local taken time is within `toleranceSeconds` of the given naive local datetime. */
  async findByLocalTime(local: string, toleranceSeconds: number): Promise<ImmichAsset[]> {
    const assets = await this.searchByLocalRange(
      addSecondsNaive(local, -toleranceSeconds),
      addSecondsNaive(local, toleranceSeconds),
    );
    const target = naiveToMs(local);
    return assets.filter((a) => Math.abs(naiveToMs(a.takenAt) - target) <= toleranceSeconds * 1000);
  }

  async thumbnail(id: string, size: 'thumbnail' | 'preview'): Promise<Response> {
    return this.request(`/assets/${encodeURIComponent(id)}/thumbnail?size=${size}`);
  }

  async original(id: string): Promise<Response> {
    return this.request(`/assets/${encodeURIComponent(id)}/original`);
  }

  async upload(file: File, lastModified: Date): Promise<string> {
    const form = new FormData();
    form.set('assetData', file, file.name);
    form.set('filename', file.name);
    form.set('fileCreatedAt', lastModified.toISOString());
    form.set('fileModifiedAt', lastModified.toISOString());
    const result = await this.json<{ id: string; status: string }>('/assets', { method: 'POST', body: form });
    return result.id;
  }

  private async ensureAlbum(): Promise<string> {
    if (this.albumId) return this.albumId;
    const albums = await this.json<{ id: string; albumName: string }[]>('/albums');
    const existing = albums.find((a) => a.albumName === this.albumName);
    const id =
      existing?.id ??
      (await this.json<{ id: string }>('/albums', { method: 'POST', body: JSON.stringify({ albumName: this.albumName }) })).id;
    this.albumId = id;
    return id;
  }

  async addToAlbum(assetIds: string[]): Promise<void> {
    if (!assetIds.length) return;
    if (this.albumDisabled) {
      console.log(`Álbum desactivado: no se añaden ${assetIds.length} fotos a «${this.albumName}»`);
      return;
    }
    const albumId = await this.ensureAlbum();
    await this.json(`/albums/${albumId}/assets`, { method: 'PUT', body: JSON.stringify({ ids: assetIds }) });
  }
}

function toAsset(dto: AssetDto): ImmichAsset {
  return { id: dto.id, takenAt: normalizeLocal(dto.localDateTime ?? dto.fileCreatedAt), fileName: dto.originalFileName };
}
