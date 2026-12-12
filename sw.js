// Service worker: caches the app shell so the app opens instantly and works offline.
// Data is NOT cached here (that is js/core/store.js + js/sync/). Stub for now.
const CACHE = 'pdt-shell-v1';
const SHELL = ['./', './index.html', './css/styles.css', './js/main.js'];

self.addEventListener('install', (e) => {
  // TODO: pre-cache SHELL and all JS modules
});
self.addEventListener('activate', (e) => {
  // TODO: delete old caches
});
self.addEventListener('fetch', (e) => {
  // TODO: cache-first for the shell, network-only for googleapis.com
});
