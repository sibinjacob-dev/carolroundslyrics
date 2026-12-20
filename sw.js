const CACHE_NAME = 'carol-lyrics-shell-local';
const APP_SHELL = [
  './vachanangal.html', './scripts/verses.js',
  './styles/fonts/noto-sans-malayalam-malayalam-wght-normal.woff2',
  './', './index.html', './lyrics.html', './styles/mainpage.css?v=5.2.37',
  './img/carol-rounds-animation.webp',
  './scripts/index.js?v=3', './scripts/lyrics.js?v=14', './scripts/song-data.js', './scripts/app.js?v=3',
  './scripts/christmas.js?v=5', './app.webmanifest',
  './img/carol-rounds-icon-180.png', './img/carol-rounds-icon-192.png', './img/carol-rounds-icon-512.png'
];

const isSameOrigin = (request) => new URL(request.url).origin === self.location.origin;
const isSongData = (request) => new URL(request.url).pathname.endsWith('/scripts/song-data.js');

self.addEventListener('install', (event) => {
  const requests = APP_SHELL.map((path) => new Request(new URL(path, self.location.href), { cache: 'reload' }));
  event.waitUntil(caches.open(CACHE_NAME)
    .then((cache) => cache.addAll(requests))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((names) => Promise.all(
    names.filter((name) => name.startsWith('carol-lyrics-') && name !== CACHE_NAME)
      .map((name) => caches.delete(name))
  )).then(() => self.clients.claim()));
});

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  const refresh = fetch(request).then((response) => {
    if (response.ok) cache.put(request, response.clone());
    return response;
  }).catch(() => undefined);
  return cached || refresh || Response.error();
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !isSameOrigin(request)) return;

  // Lyrics appear instantly from cache, then refresh silently when online.
  if (isSongData(request)) {
    event.respondWith(staleWhileRevalidate(request));
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(caches.match(request, { ignoreSearch: true }).then((cached) => cached || fetch(request)));
    return;
  }

  event.respondWith(caches.match(request).then((cached) => cached || staleWhileRevalidate(request)));
});
