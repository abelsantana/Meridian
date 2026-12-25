// Offline copy of the app. Songs live in localStorage, which updates never touch.
// `npm run stamp` refreshes this build id; a test fails if it is out of date.
const CACHE = 'meridian-3.1.0-3e21030d';
const FILES = [
  './',
  'style.css',
  'app.js',
  'art.js',
  'audio.js',
  'balance.js',
  'compose.js',
  'core.js',
  'form.js',
  'movement.js',
  'notestore.js',
  'sky.js',
  'words.js',
  'presets.js',
  'songs.js',
  'ui/arrangement.js',
  'ui/ask.js',
  'ui/backdrop.js',
  'ui/background.js',
  'ui/browse.js',
  'ui/celestials.js',
  'ui/dom.js',
  'ui/editing.js',
  'ui/focus.js',
  'ui/harmonies.js',
  'ui/help.js',
  'ui/key.js',
  'ui/layout.js',
  'ui/looks.js',
  'ui/menus.js',
  'ui/movement.js',
  'ui/names.js',
  'ui/octaves.js',
  'ui/orbits.js',
  'ui/pens.js',
  'ui/player.js',
  'ui/rack.js',
  'ui/readouts.js',
  'ui/session.js',
  'ui/songinfo.js',
  'ui/songlist.js',
  'ui/songsheet.js',
  'ui/stage.js',
  'ui/status.js',
  'ui/storage.js',
  'ui/timing.js',
  'ui/touch.js',
  'ui/visualizer.js',
  'ui/working.js',
  'manifest.webmanifest',
  'icons/180.png',
  'icons/192.png',
  'icons/512.png',
  'icons/maskable.png',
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
