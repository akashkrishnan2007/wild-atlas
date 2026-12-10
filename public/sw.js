/* Wild Atlas offline shell.
 *
 * Scope:
 * - downloaded dossier pages and their Next.js chunks survive a cold start;
 * - pages the reader has already visited are available offline;
 * - map tiles are cached only as the reader pans the map (no bulk tile scrape);
 * - API calls stay network-only; the dossier page falls back to the pack stored
 *   in localStorage by the Trip Pack download.
 */

const VERSION = 'wild-atlas-v2';
const SHELL_CACHE = `${VERSION}-shell`;
const TILE_CACHE = `${VERSION}-tiles`;
const OFFLINE_URL = '/offline';
const TILE_LIMIT = 500;

const sameOrigin = (url) => url.origin === self.location.origin;

const isStaticAsset = (url) =>
  sameOrigin(url) &&
  (url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/vendor/') ||
    url.pathname.startsWith('/packs/') ||
    url.pathname === '/favicon.ico');

const isTile = (url) => url.hostname === 'tile.openstreetmap.org';

const isFont = (url) =>
  url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';

const isImageAsset = (url) =>
  /\.(svg|png|jpe?g|webp|gif|avif)$/i.test(url.pathname);

const TRANSPARENT_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"></svg>';

const assetFallback = (url) => {
  if (!isImageAsset(url)) throw new Error(`Asset unavailable offline: ${url.pathname}`);
  return new Response(TRANSPARENT_SVG, {
    status: 200,
    headers: { 'Content-Type': 'image/svg+xml' },
  });
};

async function trimCache(cacheName, limit) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= limit) return;
  await Promise.all(keys.slice(0, keys.length - limit).map((key) => cache.delete(key)));
}

async function cachePageAssets(cache, html, baseUrl) {
  const matches = html.match(/(?:src|href)="(\/_next\/static\/[^"]+|\/assets\/[^"]+)"/g) || [];
  const urls = new Set();
  for (const match of matches) {
    const value = match.replace(/^(?:src|href)="/, '').replace(/"$/, '');
    try {
      const absolute = new URL(value, baseUrl);
      if (sameOrigin(absolute)) urls.add(absolute.toString());
    } catch {
      // Ignore malformed asset references.
    }
  }
  for (const url of urls) {
    try {
      const existing = await cache.match(url);
      if (existing) continue;
      const response = await fetch(url, { cache: 'reload' });
      if (response.ok) await cache.put(url, response);
    } catch {
      // A single missing chunk must not fail the whole pack.
    }
  }
}

async function cachePage(cache, url) {
  const absolute = new URL(url, self.location.origin).toString();
  const response = await fetch(absolute, { cache: 'reload' });
  if (!response.ok) return false;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('text/html')) {
    const html = await response.clone().text();
    await cache.put(absolute, response.clone());
    await cachePageAssets(cache, html, absolute);
    return true;
  }
  await cache.put(absolute, response.clone());
  return true;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      try {
        await cachePage(cache, OFFLINE_URL);
      } catch {
        // The runtime navigation fallback still works without this page.
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith('wild-atlas-') && !name.startsWith(VERSION))
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

const OFFLINE_HTML = `<!doctype html>
<html lang="en"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Offline — Wild Atlas</title>
<style>
  body{margin:0;background:#faf8f4;color:#181917;font:16px/1.5 system-ui,sans-serif}
  main{max-width:560px;margin:12vh auto;padding:0 24px}
  .k{font:11px/1.4 ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase;color:#525650}
  h1{font:600 32px/1.15 Georgia,serif;margin:12px 0}
  p{color:#41453f}
  a{display:inline-block;margin:6px 10px 0 0;padding:10px 14px;border:1px solid #e6e1d8;border-radius:10px;color:#153e31;text-decoration:none;font-weight:600}
  a.primary{background:#153e31;color:#faf8f4;border-color:#153e31}
</style></head>
<body><main>
  <p class="k">S18 · Offline state</p>
  <h1>This page was not in your Trip Pack.</h1>
  <p>Downloaded dossiers still open from the pack. Map tiles appear only for areas you already viewed online.</p>
  <a class="primary" href="/trip-pack">Trip Pack</a>
  <a href="/saved">Saved places</a>
  <a href="/offline">Offline help</a>
</main></body></html>`;

async function networkFirstNavigation(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok && response.type === 'basic') {
      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('text/html')) {
        const html = await response.clone().text();
        await cache.put(request, response.clone());
        await cachePageAssets(cache, html, request.url);
      } else {
        await cache.put(request, response.clone());
      }
    }
    return response;
  } catch {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    const offline = await cache.match(OFFLINE_URL);
    if (offline) return offline;
    return new Response(OFFLINE_HTML, {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
  }
}

async function cacheFirst(request, cacheName, isAllowed = () => true) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (isAllowed(response)) {
    const cache = await caches.open(cacheName);
    await cache.put(request, response.clone());
  }
  return response;
}

let tileWrites = 0;

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstNavigation(request));
    return;
  }

  if (isStaticAsset(url)) {
    event.respondWith(
      cacheFirst(request, SHELL_CACHE, (response) => response.ok || response.type === 'opaque').catch(
        () => assetFallback(url),
      ),
    );
    return;
  }

  if (isFont(url)) {
    event.respondWith(
      cacheFirst(request, SHELL_CACHE, (response) => response.ok || response.type === 'opaque').catch(
        () => Response.error(),
      ),
    );
    return;
  }

  if (isTile(url)) {
    event.respondWith(
      (async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok || response.type === 'opaque') {
          const cache = await caches.open(TILE_CACHE);
          await cache.put(request, response.clone());
          tileWrites += 1;
          if (tileWrites % 25 === 0) await trimCache(TILE_CACHE, TILE_LIMIT);
        }
        return response;
      })().catch(() => Response.error()),
    );
  }
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  const reply = (payload) => {
    if (event.ports && event.ports[0]) {
      event.ports[0].postMessage(payload);
      return;
    }
    if (event.source && typeof event.source.postMessage === 'function') {
      event.source.postMessage(payload);
    }
  };

  if (data.type === 'CACHE_TRIP_PACK') {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(SHELL_CACHE);
        const urls = Array.isArray(data.urls) ? data.urls : [];
        const results = [];
        for (const url of urls) {
          try {
            const ok = await cachePage(cache, url);
            results.push({ url, ok });
          } catch (error) {
            results.push({ url, ok: false, error: String(error) });
          }
        }
        reply({ type: 'CACHE_TRIP_PACK_DONE', results });
      })(),
    );
    return;
  }

  if (data.type === 'EVICT_URLS') {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(SHELL_CACHE);
        const urls = Array.isArray(data.urls) ? data.urls : [];
        for (const url of urls) {
          try {
            await cache.delete(new URL(url, self.location.origin).toString());
          } catch {
            // Ignore malformed URLs.
          }
        }
        reply({ type: 'EVICT_URLS_DONE' });
      })(),
    );
  }
});
