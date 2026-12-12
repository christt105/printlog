import { afterEach, describe, expect, it, vi } from 'vitest';
import { ImmichClient } from '../server/immich/ImmichClient.ts';
import { ImmichError } from '../server/immich/ImmichError.ts';

interface Call {
  url: string;
  method: string;
  headers: Headers;
  body: unknown;
}

function mockFetch(responder: (call: Call) => unknown) {
  const calls: Call[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    const call = { url, method: init.method ?? 'GET', headers: new Headers(init.headers), body: init.body };
    calls.push(call);
    const result = responder(call);
    if (result instanceof Response) return result;
    return new Response(JSON.stringify(result), { status: 200, headers: { 'content-type': 'application/json' } });
  });
  return calls;
}

afterEach(() => vi.unstubAllGlobals());

const client = () => new ImmichClient('http://immich:2283/', 'secret');
const dto = (id: string, localDateTime: string, name = `${id}.jpg`) => ({
  id,
  originalFileName: name,
  localDateTime,
  fileCreatedAt: 'x',
});

describe('ImmichClient', () => {
  it('paginates a local range, converts bounds and maps takenAt to naive local', async () => {
    const calls = mockFetch((call) => {
      const page = JSON.parse(call.body as string).page;
      return page === 1
        ? { assets: { items: [dto('a', '2026-11-27T18:48:02.000Z')], nextPage: '2' } }
        : { assets: { items: [dto('b', '2026-11-27T19:00:00.000Z')], nextPage: null } };
    });
    const assets = await client().searchByLocalRange('2026-11-27T18:00:00', '2026-11-27T21:30:00');
    expect(assets).toEqual([
      { id: 'a', takenAt: '2026-11-27T18:48:02', fileName: 'a.jpg' },
      { id: 'b', takenAt: '2026-11-27T19:00:00', fileName: 'b.jpg' },
    ]);
    expect(calls).toHaveLength(2);
    expect(calls[0].url).toBe('http://immich:2283/api/search/metadata');
    expect(calls[0].headers.get('x-api-key')).toBe('secret');
    const body = JSON.parse(calls[0].body as string);
    expect(body).toMatchObject({ type: 'IMAGE', order: 'asc', page: 1 });
    expect(body.takenAfter).toBe(new Date('2026-11-27T18:00:00').toISOString());
    expect(body.takenBefore).toBe(new Date('2026-11-27T21:30:00').toISOString());
  });

  it('filters findByLocalTime by tolerance', async () => {
    mockFetch(() => ({
      assets: {
        items: [dto('in', '2026-11-27T18:48:03.000Z'), dto('out', '2026-11-27T18:48:06.000Z')],
        nextPage: null,
      },
    }));
    const found = await client().findByLocalTime('2026-11-27T18:48:02', 2);
    expect(found.map((a) => a.id)).toEqual(['in']);
  });

  it('finds by exact file name', async () => {
    mockFetch(() => ({ assets: { items: [dto('a', '2026-01-01T00:00:00.000Z', 'IMG_1.jpg'), dto('b', '2026-01-01T00:00:00.000Z', 'IMG_10.jpg')] } }));
    expect((await client().findByFileName('IMG_1.jpg')).map((a) => a.id)).toEqual(['a']);
  });

  it('requests thumbnails and originals', async () => {
    const calls = mockFetch(() => new Response('bytes', { status: 200 }));
    await client().thumbnail('x/1', 'preview');
    const original = await client().original('abc');
    expect(await original.text()).toBe('bytes');
    expect(calls[0].url).toBe('http://immich:2283/api/assets/x%2F1/thumbnail?size=preview');
    expect(calls[1].url).toBe('http://immich:2283/api/assets/abc/original');
  });

  it('uploads with the fields Immich v3 requires', async () => {
    const calls = mockFetch(() => ({ id: 'new', status: 'created' }));
    const id = await client().upload(new File(['x'], 'foto.jpg', { type: 'image/jpeg' }), new Date('2026-10-06T10:00:00Z'));
    expect(id).toBe('new');
    const form = calls[0].body as FormData;
    expect(form.get('fileCreatedAt')).toBe('2026-10-06T10:00:00.000Z');
    expect(form.get('fileModifiedAt')).toBe('2026-10-06T10:00:00.000Z');
    expect(form.get('filename')).toBe('foto.jpg');
    expect((form.get('assetData') as File).name).toBe('foto.jpg');
    expect(calls[0].headers.get('content-type')).toBeNull();
  });

  it('creates the default album once and reuses it', async () => {
    const calls = mockFetch((call) => {
      if (call.method === 'GET') return [{ id: 'other', albumName: 'Viajes' }];
      if (call.url.endsWith('/albums')) return { id: 'alb' };
      return [];
    });
    const c = client();
    await c.addToAlbum(['a']);
    await c.addToAlbum(['b']);
    const creates = calls.filter((x) => x.method === 'POST');
    expect(creates).toHaveLength(1);
    expect(JSON.parse(creates[0].body as string)).toEqual({ albumName: 'Impresiones 3D' });
    const puts = calls.filter((x) => x.method === 'PUT');
    expect(puts.map((p) => p.url)).toEqual(Array(2).fill('http://immich:2283/api/albums/alb/assets'));
    expect(JSON.parse(puts[1].body as string)).toEqual({ ids: ['b'] });
  });

  it('reuses an existing album and skips empty adds', async () => {
    const calls = mockFetch(() => [{ id: 'existing', albumName: 'Mi album' }]);
    const c = new ImmichClient('http://immich:2283', 'k', 'Mi album');
    await c.addToAlbum([]);
    expect(calls).toHaveLength(0);
    await c.addToAlbum(['a']);
    expect(calls.some((x) => x.method === 'POST')).toBe(false);
    expect(calls[1].url).toContain('/albums/existing/assets');
  });

  it('never calls the album API when albums are disabled', async () => {
    const calls = mockFetch(() => ({}));
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    await new ImmichClient('http://immich:2283', 'k', 'Prueba', true).addToAlbum(['a', 'b']);
    expect(calls).toHaveLength(0);
    expect(log).toHaveBeenCalledWith(expect.stringContaining('2 fotos'));
    log.mockRestore();
  });

  it('maps HTTP errors to ImmichError with the API message', async () => {
    mockFetch(() => new Response(JSON.stringify({ message: 'Invalid API key' }), { status: 401 }));
    const error = await client().searchByLocalRange('2026-01-01T00:00:00', '2026-01-02T00:00:00').catch((e) => e);
    expect(error).toBeInstanceOf(ImmichError);
    expect(error.status).toBe(401);
    expect(error.message).toBe('Immich 401: Invalid API key');
  });

  it('falls back to the raw body for non-JSON errors', async () => {
    mockFetch(() => new Response('boom', { status: 502 }));
    const error = await client().original('a').catch((e) => e);
    expect(error.message).toBe('Immich 502: boom');
  });
});
