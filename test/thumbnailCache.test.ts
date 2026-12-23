import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { sliceThumbUrl } from '../web/src/api.ts';

const ORIGIN = 'http://printlog.test';

/** Runs the service worker with in-memory caches and returns how it answers a GET. */
function serviceWorker(network: (url: string) => string) {
  const listeners: Record<string, (event: any) => void> = {};
  const stores = new Map<string, Map<string, Response>>();
  const open = async (name: string) => {
    const store = stores.get(name) ?? new Map<string, Response>();
    stores.set(name, store);
    return {
      match: async (request: Request) => store.get(request.url)?.clone(),
      put: async (request: Request, response: Response) => void store.set(request.url, response),
    };
  };
  runInNewContext(readFileSync(join(import.meta.dirname, '../web/public/sw.js'), 'utf8'), {
    self: { addEventListener: (type: string, listener: (event: any) => void) => (listeners[type] = listener) },
    caches: { open },
    fetch: async (request: Request) => new Response(network(request.url)),
    location: { origin: ORIGIN },
    URL,
    Request,
  });
  return async (path: string): Promise<string> => {
    let answer: Promise<Response> | undefined;
    listeners.fetch!({ request: new Request(ORIGIN + path), respondWith: (response: Promise<Response>) => (answer = response) });
    return (await answer!).text();
  };
}

describe('thumbnail caching in the browser', () => {
  it('puts the version of the picture in the URL', () => {
    expect(sliceThumbUrl(61, 'abc-r1')).toBe('/api/slices/61/thumbnail?v=abc-r1');
    expect(sliceThumbUrl(61, null)).toBe('/api/slices/61/thumbnail');
  });

  it('keeps versioned thumbnails and photos in the service worker, but not unversioned thumbnails', async () => {
    let picture = 'old';
    const load = serviceWorker(() => picture);
    const versioned = sliceThumbUrl(61, 'abc');
    const kept = [versioned, '/api/immich/assets/a/thumbnail', '/api/immich/assets/a/thumbnail?size=preview'];
    for (const url of [...kept, sliceThumbUrl(61, null)]) expect(await load(url)).toBe('old');
    picture = 'new';
    for (const url of kept) expect(await load(url), url).toBe('old');
    expect(await load(sliceThumbUrl(61, 'abc-r1'))).toBe('new');
    expect(await load(sliceThumbUrl(61, null))).toBe('new');
  });
});
