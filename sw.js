// Service worker: lets the app open with no signal, and makes updates arrive straight away.
// Strategy for the app's own files: network first (so a new version is picked up on the next open),
// falling back to the cached copy when offline. Google's sign-in and APIs are never cached.
const CACHE = 'lockin-shell-v10';
const SHELL = [
  './', './index.html', './manifest.webmanifest', './css/styles.css',
  './assets/icons/icon.svg', './assets/icons/icon-180.png', './assets/icons/icon-192.png', './assets/icons/icon-512.png',
  './claude/daily-recall-task.md',
  './js/main.js',
  './js/core/config.js', './js/core/defaults.js', './js/core/photo-store.js', './js/core/router.js',
  './js/core/store.js', './js/core/ui.js',
  './js/logic/allocation.js', './js/logic/merge.js', './js/logic/motivation.js', './js/logic/recall.js',
  './js/logic/reflection.js', './js/logic/session.js', './js/logic/stats.js',
  './js/sync/docs-store.js', './js/sync/github-bridge.js', './js/sync/google-api.js', './js/sync/google-auth.js', './js/sync/photos.js', './js/sync/sync.js',
  './js/timer/alarm.js', './js/timer/ios-shortcut.js', './js/timer/timer.js', './js/timer/wakelock.js',
  './js/views/extra.js', './js/views/history.js', './js/views/home.js', './js/views/log.js', './js/views/plan.js',
  './js/views/recall.js', './js/views/reflect.js', './js/views/run.js', './js/views/settings.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(async () => (await caches.match(req, { ignoreSearch: true }))
        || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error())),
  );
});
