// Drift-free timing based on timestamps (Date.now()), not on counting setInterval ticks, so it stays
// correct when the tab sleeps or the page is reloaded. The phase state itself lives in the session
// (session.runtime), saved by the store; this module only drives screen refreshes.

// Time spent in the current phase: saved time plus the running segment.
export function elapsedMs(runtime, now = Date.now()) {
  return (runtime.accMs || 0) + (runtime.runningSince ? now - runtime.runningSince : 0);
}

// Calls `onTick` a few times a second while visible, and immediately when the page comes back.
export function createTicker(onTick, everyMs = 250) {
  const id = setInterval(onTick, everyMs);
  const vis = () => { if (document.visibilityState === 'visible') onTick(); };
  document.addEventListener('visibilitychange', vis);
  return () => {
    clearInterval(id);
    document.removeEventListener('visibilitychange', vis);
  };
}
