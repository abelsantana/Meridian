// Offline copy of the app. Songs live in localStorage, which updates never touch.
// `npm run stamp` refreshes this build id; a test fails if it is out of date.
const BUILD = '7a71c398',
  CACHE = 'meridian-4.1.0-' + BUILD;
const FILES = [
  './',
  'style.css',
  'app.js',
  'art.js',
  'audio.js',
  'balance.js',
  'build.js',
  'compose.js',
  'core.js',
  'decks.js',
  'form.js',
  'harmony.js',
  'movement.js',
  'names.js',
  'notestore.js',
  'pads.js',
  'sky.js',
  'steer.js',
  'waves.js',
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
// Fetches every file afresh, and checks that together they are this build. For a few minutes
// after an update a server can still send some of the old files, and a mix of the two would be
// kept until the next update. If the check fails the old copy stays, and the browser tries again
// on a later visit.
async function keepCopy() {
  const answers = await Promise.all(FILES.map(f => fetch(new Request(f, { cache: 'reload' })))),
    parts = await Promise.all(answers.map(answer => answer.clone().arrayBuffer())),
    digest = await crypto.subtle.digest('SHA-256', await new Blob(parts).arrayBuffer()),
    id = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
  if (!answers.every(answer => answer.ok) || !id.startsWith(BUILD))
    throw Error('This update is not complete yet.');
  const cache = await caches.open(CACHE);
  await Promise.all(FILES.map((f, i) => cache.put(f, answers[i])));
  await self.skipWaiting();
}
self.addEventListener('install', e => e.waitUntil(keepCopy()));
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
