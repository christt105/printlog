import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ImmichError } from '../server/immich/ImmichError.ts';
import { json, makeApp, printBody } from './appHelpers.ts';
import { gcode, makeLibrary } from './library.ts';

const A = 'a9676bdd-2519-430d-aca2-52e594cb6e81';
const B = 'b9676bdd-2519-430d-aca2-52e594cb6e81';
const C = 'c9676bdd-2519-430d-aca2-52e594cb6e81';

let lib: ReturnType<typeof makeLibrary>;
let sliceId: number;

const asset = (id: string, takenAt: string) => ({ id, takenAt, fileName: `${id}.jpg` });

function mockImmich() {
  return {
    searchByLocalRange: vi.fn(async () => [asset(A, '2026-11-27T18:48:02'), asset(B, '2026-11-27T21:03:10'), asset(C, '2026-11-27T23:59:59')]),
    asset: vi.fn(async (id: string) => asset(id, '2026-11-27T18:48:02')),
    thumbnail: vi.fn(async () => new Response('thumb', { headers: { 'content-type': 'image/webp' } })),
    original: vi.fn(async () => new Response('full', { headers: { 'content-type': 'image/jpeg' } })),
    upload: vi.fn(async () => A),
    addToAlbum: vi.fn(async () => undefined),
  };
}

beforeEach(async () => {
  lib = makeLibrary();
  lib.write('31.04_Impresiones/Mercusys.gcode', gcode({ slicedAt: '2026-11-27 at 18:00:00' }));
  lib.write('31.04_Impresiones/Otro.gcode', gcode({ slicedAt: '2026-11-20 at 10:00:00', salt: 'x' }));
  lib.write('31.04_Impresiones/Reciente.gcode', gcode({ slicedAt: '2026-11-28 at 10:00:00', salt: 'y' }));
  await lib.scanner.scan();
  sliceId = lib.stores.slices.linkStates().find((s) => s.file_name === 'Mercusys.gcode')!.id;
});

afterEach(() => lib.cleanup());

describe('Immich routes without Immich', () => {
  it.each(['/api/immich/assets?from=2026-11-27T00:00&to=2026-11-28T00:00', `/api/immich/assets/${A}/original`, `/api/prints/1/photo-suggestions`, `/api/slices/${1}/photo-suggestions?startedAt=2026-11-27T18:15:00`])(
    'answers 503 for %s',
    async (path) => {
      expect((await makeApp(lib).request(path)).status).toBe(503);
    },
  );
});

describe('Immich routes', () => {
  it('lists assets for a local range and validates it', async () => {
    const immich = mockImmich();
    const app = makeApp(lib, immich);
    const res = await app.request('/api/immich/assets?from=2026-11-27T00:00:00&to=2026-11-28T00:00:00');
    expect(await res.json()).toHaveLength(3);
    expect(immich.searchByLocalRange).toHaveBeenCalledWith('2026-11-27T00:00:00', '2026-11-28T00:00:00');
    for (const query of ['', '?from=2026-11-27T00:00:00', '?from=2026-11-28T00:00:00&to=2026-11-27T00:00:00', '?from=2026-01-01T00:00:00&to=2026-12-01T00:00:00']) {
      expect((await app.request(`/api/immich/assets${query}`)).status, query).toBe(400);
    }
  });

  it('proxies thumbnails and originals with caching headers', async () => {
    const immich = mockImmich();
    const app = makeApp(lib, immich);
    const thumb = await app.request(`/api/immich/assets/${A}/thumbnail?size=preview`);
    expect(thumb.headers.get('content-type')).toBe('image/webp');
    expect(thumb.headers.get('cache-control')).toBe('private, max-age=86400');
    expect(await thumb.text()).toBe('thumb');
    expect(immich.thumbnail).toHaveBeenCalledWith(A, 'preview');
    const original = await app.request(`/api/immich/assets/${A}/original`);
    expect(await original.text()).toBe('full');
    expect((await app.request('/api/immich/assets/zzz/thumbnail')).status).toBe(400);
    expect((await app.request(`/api/immich/assets/${A}/thumbnail?size=huge`)).status).toBe(400);
  });

  it('answers 502 when Immich fails', async () => {
    const immich = mockImmich();
    immich.original.mockRejectedValue(new ImmichError(500, 'Immich 500: boom'));
    const res = await makeApp(lib, immich).request(`/api/immich/assets/${A}/original`);
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'Immich 500: boom' });
  });

  it('uploads a photo into the album and returns its taken time', async () => {
    const immich = mockImmich();
    const app = makeApp(lib, immich);
    const form = new FormData();
    form.set('file', new File(['x'], 'p.jpg', { type: 'image/jpeg' }));
    form.set('lastModified', '1700000000000');
    const res = await app.request('/api/immich/upload', { method: 'POST', body: form });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ id: A, takenAt: '2026-11-27T18:48:02' });
    expect(immich.addToAlbum).toHaveBeenCalledWith([A]);
    const bad = new FormData();
    bad.set('file', new File(['x'], 'p.txt', { type: 'text/plain' }));
    expect((await app.request('/api/immich/upload', { method: 'POST', body: bad })).status).toBe(400);
  });

  it('suggests photos around a print, excluding linked ones', async () => {
    const immich = mockImmich();
    const app = makeApp(lib, immich);
    const created = await (await app.request('/api/prints', json('POST', printBody({ sliceId, startedAt: '2026-11-27T18:15:00' })))).json();
    const first = await (await app.request(`/api/prints/${created.id}/photo-suggestions`)).json();
    expect(first.map((a: { id: string }) => a.id)).toEqual([A, B]);
    const [from, to] = immich.searchByLocalRange.mock.calls[0] as unknown as [string, string];
    expect(from).toBe('2026-11-27T17:45:00');
    expect(to).toBe('2026-11-27T21:25:00');
    await app.request(`/api/prints/${created.id}/photos`, json('PUT', { assetIds: [A] }));
    const second = await (await app.request(`/api/prints/${created.id}/photo-suggestions`)).json();
    expect(second.map((a: { id: string }) => a.id)).toEqual([B]);
    expect(immich.addToAlbum).toHaveBeenCalledWith([A]);
    expect((await app.request('/api/prints/999/photo-suggestions')).status).toBe(404);
  });

  it('suggests photos for a slice and validates startedAt', async () => {
    const app = makeApp(lib, mockImmich());
    const res = await app.request(`/api/slices/${sliceId}/photo-suggestions?startedAt=2026-11-27T18:15:00`);
    expect((await res.json()).map((a: { id: string }) => a.id)).toEqual([A, B]);
    expect((await app.request(`/api/slices/${sliceId}/photo-suggestions`)).status).toBe(400);
    expect((await app.request('/api/slices/999/photo-suggestions?startedAt=2026-11-27T18:15:00')).status).toBe(404);
  });

  it('stores the photo time known by Immich and keeps it for photos already linked', async () => {
    const immich = mockImmich();
    const app = makeApp(lib, immich);
    const created = await (await app.request('/api/prints', json('POST', printBody()))).json();
    await app.request(`/api/prints/${created.id}/photos`, json('PUT', { assetIds: [A] }));
    immich.asset.mockRejectedValue(new ImmichError(404, 'nope'));
    immich.addToAlbum.mockRejectedValue(new Error('album down'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const res = await app.request(`/api/prints/${created.id}/photos`, json('PUT', { assetIds: [B, A] }));
    expect((await res.json()).photos).toEqual([
      { assetId: B, takenAt: null, position: 0 },
      { assetId: A, takenAt: '2026-11-27T18:48:02', position: 1 },
    ]);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('suggests the slices sliced before a photo, newest first', async () => {
    const immich = mockImmich();
    immich.asset.mockResolvedValue(asset(A, '2026-11-27T18:48:02'));
    const res = await makeApp(lib, immich).request(`/api/immich/assets/${A}/slice-suggestion`);
    const slices = await res.json();
    expect(slices.map((s: { fileName: string }) => s.fileName)).toEqual(['Mercusys.gcode', 'Otro.gcode']);
    expect(slices[0]).toHaveProperty('printCount');
    expect((await makeApp(lib, immich).request('/api/immich/assets/xyz/slice-suggestion')).status).toBe(400);
  });
});
