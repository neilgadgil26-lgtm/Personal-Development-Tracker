// Hands a timer to the phone's own Clock app, which rings even when the phone is locked.
// iPhone: runs the Shortcut named in CONFIG.IOS_SHORTCUT_NAME with the minutes as input
//   (create it once: Receive Text input -> Start Timer for [Shortcut Input] minutes; see docs/setup.md).
// Windows: opens the Clock app (Windows doesn't let a web page set the timer length).
import { CONFIG } from '../core/config.js';

export function isIOS() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

export function isWindows() {
  return /Windows/.test(navigator.userAgent);
}

export function startClockTimer(minutes) {
  const url = `shortcuts://run-shortcut?name=${encodeURIComponent(CONFIG.IOS_SHORTCUT_NAME)}`
    + `&input=text&text=${encodeURIComponent(String(Math.max(1, Math.ceil(minutes))))}`;
  window.location.href = url;
}

export function openWindowsClock() {
  window.location.href = 'ms-clock:';
}
