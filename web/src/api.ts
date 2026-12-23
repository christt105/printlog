import { useCallback, useEffect, useState } from 'preact/hooks';
import type { AppConfig } from '../../shared/types/AppConfig.ts';
import type { ModelDetail } from '../../shared/types/ModelDetail.ts';
import type { SliceDetail } from '../../shared/types/SliceDetail.ts';

/** Fetches JSON from the API, throwing the server's Spanish error message on failure. */
export async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData)) headers.set('content-type', 'application/json');
  let res: Response;
  try {
    res = await fetch(path, { ...init, headers });
  } catch {
    throw new Error('Sin conexión con el servidor');
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? `Error ${res.status}`);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

const cache = new Map<string, unknown>();
let generation = 0;

/** Increases whenever cached data is invalidated, so pages that keep their own state know to reload. */
export function dataGeneration(): number {
  return generation;
}

/** Replaces the cached response of a GET path, so pages that read it show the new data at once. */
export function setCached<T>(path: string, data: T) {
  cache.set(path, data);
}

/** Drops cached responses whose path starts with `prefix`. */
export function invalidate(prefix: string) {
  generation += 1;
  for (const key of cache.keys()) if (key.startsWith(prefix)) cache.delete(key);
}

/**
 * Loads a GET path. A cached copy is shown at once (so going back does not flash a loader)
 * and refreshed in the background. `null` skips the request.
 */
export function useApi<T>(path: string | null): { data: T | null; error: string | null; reload: () => void; mutate: (data: T) => void } {
  const [state, setState] = useState<{ path: string | null; data: T | null; error: string | null }>(() => ({
    path,
    data: path ? ((cache.get(path) as T | undefined) ?? null) : null,
    error: null,
  }));
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!path) return;
    let cancelled = false;
    const cached = (cache.get(path) as T | undefined) ?? null;
    setState((s) => (s.path === path ? s : { path, data: cached, error: null }));
    request<T>(path).then(
      (data) => {
        cache.set(path, data);
        if (!cancelled) setState({ path, data, error: null });
      },
      (err: Error) => {
        if (!cancelled) setState((s) => ({ path, data: s.path === path ? s.data : null, error: err.message }));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [path, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  const mutate = useCallback(
    (data: T) => {
      if (!path) return;
      cache.set(path, data);
      setState({ path, data, error: null });
    },
    [path],
  );
  if (state.path !== path) return { data: path ? ((cache.get(path) as T | undefined) ?? null) : null, error: null, reload, mutate };
  return { data: state.data, error: state.error, reload, mutate };
}

let configPromise: Promise<AppConfig> | null = null;

/** App configuration, fetched once. */
export function useConfig(): AppConfig | null {
  const [config, setConfig] = useState<AppConfig | null>(null);
  useEffect(() => {
    configPromise ??= request<AppConfig>('/api/config').catch(() => ({
      immich: false,
      immichPublicUrl: null,
      fileBrowserBaseUrl: null,
      version: '',
    }));
    void configPromise.then(setConfig);
  }, []);
  return config;
}

/** Marks a slice as one that will never be printed, or brings it back. */
export async function setSliceDiscarded(sliceId: number, discarded: boolean): Promise<SliceDetail> {
  const detail = await request<SliceDetail>(`/api/slices/${sliceId}/discarded`, {
    method: 'PUT',
    body: JSON.stringify({ discarded }),
  });
  setCached(`/api/slices/${sliceId}`, detail);
  invalidate('/api/models');
  invalidate('/api/timeline');
  return detail;
}

/** Archives a model so it drops to the end of the list, or brings it back. */
export async function setModelArchived(modelId: number, archived: boolean): Promise<ModelDetail> {
  const detail = await request<ModelDetail>(`/api/models/${modelId}/archived`, {
    method: 'PUT',
    body: JSON.stringify({ archived }),
  });
  setCached(`/api/models/${modelId}`, detail);
  invalidate('/api/models');
  return detail;
}

/** Links a slice to a model by hand, or back to automatic linking with `null`. */
export async function setSliceModel(sliceId: number, modelId: number | null): Promise<SliceDetail> {
  const detail = await request<SliceDetail>(`/api/slices/${sliceId}/model`, {
    method: 'PUT',
    body: JSON.stringify({ modelId }),
  });
  setCached(`/api/slices/${sliceId}`, detail);
  invalidate('/api/models');
  invalidate('/api/timeline');
  return detail;
}

/** The version makes the URL change with the picture, so no browser cache can show an old one. */
export function sliceThumbUrl(sliceId: number, version: string | null): string {
  return `/api/slices/${sliceId}/thumbnail${version ? `?v=${encodeURIComponent(version)}` : ''}`;
}

export function photoUrl(assetId: string, size: 'thumbnail' | 'preview' = 'thumbnail'): string {
  return `/api/immich/assets/${encodeURIComponent(assetId)}/thumbnail${size === 'preview' ? '?size=preview' : ''}`;
}

/** FileBrowser link to a library-relative path. */
export function fileBrowserUrl(base: string, path: string): string {
  return `${base.replace(/\/+$/, '')}/${path.split('/').map(encodeURIComponent).join('/')}`;
}
