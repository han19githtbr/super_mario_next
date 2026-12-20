const CACHE_NAME = 'super-dino-world-v2';
const CORE_ASSETS = [
  '/',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png',
];

function extractStaticAssetUrls(html) {
  const urls = new Set();
  const re = /["'](\/_next\/static\/[^"'\s)]+?)["']/g;
  let match;
  while ((match = re.exec(html)) !== null) {
    urls.add(match[1]);
  }
  return Array.from(urls);
}

async function cacheAssetSafely(cache, url) {
  try {
    const res = await fetch(url, { cache: 'reload' });
    if (res.ok) {
      await cache.put(url, res);
    }
  } catch {
    // Ignore individual asset failure so install still succeeds for remaining assets
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await Promise.all(CORE_ASSETS.map((asset) => cacheAssetSafely(cache, asset)));

      // Automatically discover and precache all Next.js hashed JS/CSS/font chunks referenced by "/"
      try {
        const homeRes = await fetch('/', { cache: 'no-store' });
        if (homeRes.ok) {
          const copy = homeRes.clone();
          await cache.put('/', copy);
          const html = await homeRes.text();
          const staticUrls = extractStaticAssetUrls(html);
          await Promise.all(staticUrls.map((url) => cacheAssetSafely(cache, url)));
        }
      } catch {
        // Fallback already cached via CORE_ASSETS
      }

      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Allows the app to push all loaded runtime chunk URLs right after first visit
self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;

  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (data.type === 'CACHE_URLS' && Array.isArray(data.urls)) {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const valid = data.urls.filter((u) => {
          try {
            const parsed = new URL(u, self.location.origin);
            return parsed.origin === self.location.origin && !parsed.pathname.startsWith('/_next/webpack-hmr');
          } catch {
            return false;
          }
        });
        await Promise.all(
          valid.map(async (u) => {
            const existing = await cache.match(u);
            if (!existing) {
              await cacheAssetSafely(cache, u);
            }
          })
        );
      })()
    );
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/_next/webpack-hmr')) return;

  // Network-first for HTML navigations so online updates arrive cleanly, with full offline fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return res;
        })
        .catch(() =>
          caches
            .match(request, { ignoreSearch: true })
            .then((cached) => cached || caches.match('/', { ignoreSearch: true }))
        )
    );
    return;
  }

  // Cache-first with background refresh (stale-while-revalidate) for JS/CSS/icons/static assets
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return res;
        })
        .catch(() => cached || Response.error());
      return cached || networkFetch;
    })
  );
});
