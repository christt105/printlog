const SHELL = 'printlog-shell-v1';
const API = 'printlog-api-v1';
const IMAGES = 'printlog-images-v2';
const KEEP = [SHELL, API, IMAGES];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((cache) => cache.addAll(['/', '/manifest.webmanifest', '/icon.svg', '/icon-192.png'])));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !KEEP.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch (err) {
    const cached = await cache.match(request);
    if (cached) return cached;
    throw err;
  }
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

// Cached for good, so a slice thumbnail only counts when its URL carries the version of the picture.
const IMAGE_URLS = [/^\/api\/slices\/\d+\/thumbnail\?v=/, /^\/api\/immich\/assets\/[^/]+\/thumbnail(\?|$)/];
const FILE_PATHS = [/^\/api\/slices\/\d+\/file$/, /^\/api\/model-files\/\d+\/file$/, /^\/api\/immich\/assets\/[^/]+\/original$/];

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== location.origin) return;

  if (IMAGE_URLS.some((re) => re.test(url.pathname + url.search))) {
    event.respondWith(cacheFirst(request, IMAGES));
  } else if (FILE_PATHS.some((re) => re.test(url.pathname))) {
    return;
  } else if (url.pathname.startsWith('/api/')) {
    event.respondWith(networkFirst(request, API));
  } else if (request.mode === 'navigate') {
    event.respondWith(networkFirst(new Request('/'), SHELL));
  } else if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(request, SHELL));
  } else {
    event.respondWith(networkFirst(request, SHELL));
  }
});
