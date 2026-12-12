// Entry point: loads cached data, starts sync, registers the service worker, and hands off to the router.
import { initRouter } from './core/router.js';
import { store } from './core/store.js';
import { initAuth } from './sync/google-auth.js';
import { startSync } from './sync/sync.js';

async function boot() {
  store.loadFromCache();      // instant start from localStorage
  initRouter(document.getElementById('app'));
  await initAuth();           // Google sign-in (personal account)
  startSync();                // pull master copy from the Google Doc, push the offline queue
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');
}

boot();
