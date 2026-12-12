// Keeps the screen awake during timers (Screen Wake Lock API: iOS Safari 16.4+, Chrome, Edge).
// The lock is dropped by the browser when the page is hidden, so it is re-requested on return.
let lock = null;
let wanted = false;

async function acquire() {
  try {
    if ('wakeLock' in navigator && document.visibilityState === 'visible') {
      lock = await navigator.wakeLock.request('screen');
    }
  } catch { /* not allowed right now */ }
}

document.addEventListener('visibilitychange', () => {
  if (wanted && document.visibilityState === 'visible') acquire();
});

export async function keepAwake() {
  wanted = true;
  if (!lock) await acquire();
}

export function release() {
  wanted = false;
  if (lock) lock.release().catch(() => {});
  lock = null;
}
