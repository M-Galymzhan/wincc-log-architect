/*
 * Offline support. The version comes from the registration URL (/sw.js?v=...),
 * so every release gets its own cache and the previous one is removed.
 */
const VERSION = new URL(self.location.href).searchParams.get('v') || 'dev';
const CACHE_PREFIX = 'wincc-log-architect-';
const CACHE_NAME = `${CACHE_PREFIX}${VERSION}`;

const PAGES = ['ru', 'en'].flatMap((lang) =>
  ['', '/unified', '/comfort', '/professional', '/master-tags', '/wincc-log-retention', '/unified-sd-card-full'].map((path) => `/${lang}${path}`)
);
const FILES = [
  '/manifest.webmanifest',
  '/favicon.ico',
  '/favicon.svg',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png',
];
const STATIC_PATH = '/_next/static/';
/** Query strings (such as a deployment ID) and headers never select another version of a file. */
const MATCH = { ignoreSearch: true, ignoreVary: true };

/** Stores the files that the cache does not have yet. A failed download does not stop the others. */
async function addMissing(cache, urls) {
  await Promise.allSettled(
    urls.map(async (url) => {
      if (await cache.match(url, MATCH)) return;
      const response = await fetch(url, { cache: 'no-cache' });
      if (response.ok && !response.redirected) await cache.put(url, response);
    })
  );
}

/** Pages, icons and every script, style and font of the build (the list is made by `next build`). */
async function completeCache() {
  const cache = await caches.open(CACHE_NAME);
  await addMissing(cache, [...PAGES, ...FILES]);
  const response = await fetch('/precache.json', { cache: 'no-cache' });
  if (response.ok) await addMissing(cache, await response.json());
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    completeCache()
      .catch(() => {
        // The network was lost half way: the page asks to complete the cache on the next visit
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'COMPLETE_CACHE') event.waitUntil(completeCache().catch(() => {}));
});

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request, MATCH);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

async function networkFirstPage(request, pathname) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    if (response.ok && !response.redirected && PAGES.includes(pathname)) {
      await cache.put(pathname, response.clone());
    }
    return response;
  } catch {
    const page = pathname.replace(/\/+$/, '') || '/ru';
    const home = page === '/en' || page.startsWith('/en/') ? '/en' : '/ru';
    return (
      (await cache.match(page, MATCH)) ||
      (await cache.match(home, MATCH)) ||
      new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } })
    );
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstPage(request, url.pathname));
  } else if (url.pathname.startsWith(STATIC_PATH) || FILES.includes(url.pathname)) {
    event.respondWith(cacheFirst(request));
  }
  // Router data requests (RSC) go to the network. Without it Next.js falls back to a page load,
  // which is answered from the cache above.
});
