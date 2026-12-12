// Entry point: loads cached data, starts the router, then Google sign-in and sync.
import { initRouter, refresh, currentRoute } from './core/router.js';
import { store } from './core/store.js';
import { initAuth, signIn, isConnected, signInError } from './sync/google-auth.js';
import { startSync, status, onStatusChange, statusState, syncNow } from './sync/sync.js';
import { toast } from './core/ui.js';

function showStatus() {
  const el = document.getElementById('sync-status');
  el.textContent = isConnected() ? status() : 'Saved on this device';
  el.classList.toggle('action', statusState().state === 'reconnect');
}

async function boot() {
  store.loadFromCache();      // instant start from localStorage
  initRouter(document.getElementById('app'));
  showStatus();
  onStatusChange(showStatus);

  // Tapping the status reconnects Google when the hourly sign-in has run out, or syncs now.
  document.getElementById('sync-status').addEventListener('click', () => {
    if (!isConnected()) { location.hash = '#/settings'; return; }
    if (statusState().state === 'reconnect') {
      signIn().then(() => syncNow()).catch((e) => toast(signInError(e), 4000));
    } else {
      syncNow();
    }
  });

  // Data merged in from another device: redraw screens that only show data.
  store.subscribe((_, meta) => {
    if (meta?.fromSync && ['home', 'history', 'settings', 'recall'].includes(currentRoute())) refresh();
  });

  await initAuth();           // Google sign-in (personal account)
  if (['settings', 'home'].includes(currentRoute())) refresh(); // show Connect once Google has loaded
  startSync();
  // Offline support: the app opens with no signal, and picks up new versions on the next open.
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
}

boot();
