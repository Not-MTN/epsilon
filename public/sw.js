/* Epsilon service worker. Bump VERSION whenever this file changes so clients fetch a fresh shell. */
const VERSION = 'epsilon-s3-2026-12-20b';
const SHELL_CACHE = `${VERSION}-shell`;
const ASSET_CACHE = `${VERSION}-assets`;
const SHELL_PAGES = ['/', '/lesson', '/lab', '/textbook', '/solver', '/nahaei', '/speed'];
const EXTRA = ['/icon.svg', '/manifest.webmanifest'];
const ASSET_RE = /\.(?:woff2?|ttf|svg|png|ico|jpg|webp)$/i;

// Never cached: auth and sync traffic is always passed straight to the network.
const isNeverCache = path => path.startsWith('/api/');

async function precache() {
  const shell = await caches.open(SHELL_CACHE);
  const assets = await caches.open(ASSET_CACHE);
  const assetUrls = new Set();
  for (const page of SHELL_PAGES) {
    try {
      const res = await fetch(page, {cache: 'reload'});
      if (!res.ok) continue;
      await shell.put(page, res.clone());
      const html = await res.text();
      for (const m of html.matchAll(/\/_next\/static\/[^"'\s<>)\\]+/g)) assetUrls.add(m[0]);
    } catch (_) {
      /* a page that fails to precache is simply fetched online later */
    }
  }
  for (const extra of EXTRA) {
    try {
      const res = await fetch(extra, {cache: 'reload'});
      if (res.ok) await shell.put(extra, res.clone());
    } catch (_) {}
  }
  // Pull CSS once to discover font files (Vazirmatn and KaTeX) referenced from url(...).
  for (const url of [...assetUrls]) {
    if (!url.endsWith('.css')) continue;
    try {
      const css = await (await fetch(url)).text();
      for (const m of css.matchAll(/url\(["']?(\/_next\/static\/[^"')]+)["']?\)/g)) assetUrls.add(m[1]);
    } catch (_) {}
  }
  await Promise.all(
    [...assetUrls].map(async url => {
      try {
        const res = await fetch(url);
        if (res.ok) await assets.put(url, res);
      } catch (_) {}
    }),
  );
}

self.addEventListener('install', event => {
  // Waiting is intentional: the page shows an update toast and asks for activation.
  event.waitUntil(precache());
});

self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter(k => k.startsWith('epsilon-') && !k.startsWith(VERSION)).map(k => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

async function networkFirstNavigation(request, url) {
  try {
    const res = await fetch(request);
    if (res.ok) {
      const cache = await caches.open(SHELL_CACHE);
      await cache.put(url.pathname, res.clone());
    }
    return res;
  } catch (_) {
    const cached = (await caches.match(url.pathname)) || (await caches.match('/'));
    return cached || new Response('<!doctype html><meta charset="utf-8"><title>آفلاین</title><body dir="rtl" style="font-family:system-ui;padding:24px">شما آفلاین هستید. این صفحه هنوز در این دستگاه ذخیره نشده است.</body>', {status: 503, headers: {'Content-Type': 'text/html; charset=utf-8'}});
  }
}

async function networkFirstRsc(request, url) {
  const key = `/__rsc__${url.pathname}`;
  try {
    const res = await fetch(request);
    if (res.ok) {
      const cache = await caches.open(SHELL_CACHE);
      await cache.put(key, res.clone());
    }
    return res;
  } catch (_) {
    const cached = await caches.match(key);
    return cached || Response.error();
  }
}

async function staleWhileRevalidate(event, request) {
  const cache = await caches.open(ASSET_CACHE);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then(res => {
      if (res.ok) cache.put(request, res.clone());
      return res;
    })
    .catch(() => null);
  if (cached) {
    event.waitUntil(network);
    return cached;
  }
  return (await network) || Response.error();
}

self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (isNeverCache(url.pathname)) return;
  if (request.mode === 'navigate') {
    event.respondWith(networkFirstNavigation(request, url));
    return;
  }
  // Next.js client router fetches RSC payloads for in-app navigation; keep them working offline.
  if (request.headers.get('RSC') === '1') {
    event.respondWith(networkFirstRsc(request, url));
    return;
  }
  if (url.pathname.startsWith('/_next/static/') || ASSET_RE.test(url.pathname)) {
    event.respondWith(staleWhileRevalidate(event, request));
  }
});
