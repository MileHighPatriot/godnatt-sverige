// Service worker: a small script the browser keeps running beside the app.
// It sits between the app and the network, so it can answer requests from a
// saved copy when the phone is offline.

// Raise this number whenever the page and its scripts change together. A new
// name makes the browser save a complete fresh set before switching over, so
// a phone never runs a new script against an old page.
const CACHE = 'godnatt-v4';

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
  'art/everyday-allemansratten.jpg',
  'art/everyday-bastu.jpg',
  'art/everyday-fika.jpg',
  'art/everyday-lagom.jpg',
  'art/everyday-langfardsskridskor.jpg',
  'art/everyday-lordagsgodis.jpg',
  'art/everyday-nattaget.jpg',
  'art/everyday-norrsken.jpg',
  'art/everyday-orientering.jpg',
  'art/everyday-pant.jpg',
  'art/everyday-sommarstugan.jpg',
  'art/everyday-tvattstugan.jpg',
  'art/folklore-bears-tail.jpg',
  'art/folklore-dala-horse.jpg',
  'art/folklore-elf-dance.jpg',
  'art/folklore-farm-tomte.jpg',
  'art/folklore-giants-throw.jpg',
  'art/folklore-julbocken.jpg',
  'art/folklore-mitten-friend.jpg',
  'art/folklore-nervous-troll.jpg',
  'art/folklore-ratatosk.jpg',
  'art/folklore-storsjo-monster.jpg',
  'art/folklore-thors-hammer.jpg',
  'art/folklore-vattar-henhouse.jpg',
  'art/food-artsoppa.jpg',
  'art/food-falukorv.jpg',
  'art/food-knackebrod.jpg',
  'art/food-kottbullar.jpg',
  'art/food-lingon.jpg',
  'art/food-pepparkakor.jpg',
  'art/food-polkagris.jpg',
  'art/food-prinsesstarta.jpg',
  'art/food-semla.jpg',
  'art/food-smorgastarta.jpg',
  'art/food-surstromming.jpg',
  'art/food-vasterbottensost.jpg',
  'art/history-ales-stenar.jpg',
  'art/history-america-trunk.jpg',
  'art/history-birka-voyage.jpg',
  'art/history-dagen-h.jpg',
  'art/history-falun-mine.jpg',
  'art/history-gamla-uppsala.jpg',
  'art/history-gota-canal.jpg',
  'art/history-postrodden.jpg',
  'art/history-queen-kristina.jpg',
  'art/history-runestone.jpg',
  'art/history-stockholm-log.jpg',
  'art/history-tanum-carvings.jpg',
  'art/history-vasa.jpg',
  'art/history-vasaloppet.jpg',
  'art/inventors-adjustable-spanner.jpg',
  'art/inventors-bohlin-seat-belt.jpg',
  'art/inventors-celsius-backwards.jpg',
  'art/inventors-dalen-lighthouse.jpg',
  'art/inventors-flat-pack.jpg',
  'art/inventors-fuglesang.jpg',
  'art/inventors-linnaeus-parade.jpg',
  'art/inventors-milk-carton.jpg',
  'art/inventors-nobel-long-fuse.jpg',
  'art/inventors-safety-match.jpg',
  'art/inventors-sundback-zip.jpg',
  'art/inventors-vega-ice-moving.jpg',
  'art/nature-anthill.jpg',
  'art/nature-arctic-fox.jpg',
  'art/nature-bear-den.jpg',
  'art/nature-beaver-return.jpg',
  'art/nature-cranes-hornborga.jpg',
  'art/nature-lemming-year.jpg',
  'art/nature-lynx-tracks.jpg',
  'art/nature-midnight-sun.jpg',
  'art/nature-moose-tarn.jpg',
  'art/nature-reindeer-marking.jpg',
  'art/nature-salmon-run.jpg',
  'art/nature-sea-eagle.jpg',
  'art/nature-seal-pup.jpg',
  'art/nature-vitsippor.jpg',
  'art/regions-glasriket.jpg',
  'art/regions-goteborg.jpg',
  'art/regions-gotland.jpg',
  'art/regions-hoga-kusten.jpg',
  'art/regions-icehotel.jpg',
  'art/regions-kiruna.jpg',
  'art/regions-klaralven.jpg',
  'art/regions-oland.jpg',
  'art/regions-siljan.jpg',
  'art/regions-skane-oresund.jpg',
  'art/regions-stockholm-archipelago.jpg',
  'art/regions-sundsvall.jpg',
  'art/traditions-advent.jpg',
  'art/traditions-julafton.jpg',
  'art/traditions-kraftskiva.jpg',
  'art/traditions-lucia.jpg',
  'art/traditions-midsommar.jpg',
  'art/traditions-namnsdag.jpg',
  'art/traditions-nyar.jpg',
  'art/traditions-pask-witches.jpg',
  'art/traditions-sportlov.jpg',
  'art/traditions-studenten.jpg',
  'art/traditions-tjugondag-knut.jpg',
  'art/traditions-valborg.jpg',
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
