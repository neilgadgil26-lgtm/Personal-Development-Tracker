// Entry point: loads cached data, starts the router, then (from step 7) Google sign-in and sync.
import { initRouter } from './core/router.js';
import { store } from './core/store.js';
import { initAuth } from './sync/google-auth.js';
import { startSync, status } from './sync/sync.js';

async function boot() {
  store.loadFromCache();      // instant start from localStorage
  initRouter(document.getElementById('app'));
  document.getElementById('sync-status').textContent = status();
  await initAuth();           // Google sign-in (personal account) — step 7
  startSync();                // pull master copy from the Google Doc, push the queue — step 7
  // Service worker (offline support) is switched on in step 9.
}

boot();
