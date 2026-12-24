// Offline copy of the app. Songs live in localStorage, which updates never touch.
// `npm run stamp` refreshes this build id; a test fails if it is out of date.
const CACHE = 'meridian-3.1.0-b6c621df';
const FILES = [
  './',
  'style.css',
  'app.js',
  'art.js',
  'audio.js',
  'core.js',
  'sky.js',
  'words.js',
  'songs.js',
  'manifest.webmanifest',
  'icons/180.png',
  'icons/192.png',
  'icons/512.png',
];
self.addEventListener('install', e =>
  e.waitUntil(
    caches
      .open(CACHE)
      .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener('activate', e =>
  e.waitUntil(
    caches
      .keys()
      .then(keys =>
        Promise.all(
          keys.filter(k => k.startsWith('meridian-') && k !== CACHE).map(k => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url),
    home = new URL('./', self.location);
  const key = url.pathname === home.pathname + 'index.html' ? home.href : e.request;
  e.respondWith(
    caches
      .open(CACHE)
      .then(c => c.match(key, { ignoreSearch: true }))
      .then(hit => hit || fetch(e.request)),
  );
});
