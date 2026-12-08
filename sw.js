// Service worker: a small script the browser keeps running beside the app.
// It sits between the app and the network, so it can answer requests from a
// saved copy when the phone is offline.

// Raise this number whenever the page and its scripts change together. A new
// name makes the browser save a complete fresh set before switching over, so
// a phone never runs a new script against an old page.
const CACHE = 'godnatt-v2';

// Everything the app needs to run with no network. tests/precache.test.mjs
// fails if a file is added to the project but left off this list.
const SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/styles.css',
  'js/app.js',
  'js/rotation.js',
  'js/render.js',
  'js/speech.js',
  'js/store.js',
  'data/stories.json',
  'fonts/fraunces-var.woff2',
  'fonts/nunito-var.woff2',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
  'icons/favicon-32.png',
];

// install: runs once when this worker is first seen. Save the whole shell.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

// activate: clear out caches from older versions, then take over open pages.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('godnatt-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// fetch: answer from the saved copy straight away (fast, and works offline),
// and quietly fetch a fresh copy in the background for next time.
// This pattern is called "stale-while-revalidate".
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(request, { ignoreSearch: true });
      const fresh = fetch(request, { cache: 'no-cache' })
        .then((response) => {
          if (response.ok) cache.put(request, response.clone());
          return response;
        })
        .catch(() => null);

      if (cached) {
        event.waitUntil(fresh); // let the background refresh finish
        return cached;
      }
      return (await fresh) || new Response('Offline', { status: 503, statusText: 'Offline' });
    })
  );
});
