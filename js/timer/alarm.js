// Loud alarm when a block ends: Web Audio beeps plus vibration where supported.
// The beeps are scheduled on the audio clock in advance, so on the laptop they ring on time even if
// the tab is in the background. iPhone note: a web page cannot ring while the phone is locked,
// so the run screen also offers a real Clock timer through an iOS Shortcut (timer/ios-shortcut.js).

let ctx = null;
let nodes = [];

// Must be called from a tap (iOS only allows audio after a user gesture).
export function unlockAudio() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!ctx) ctx = new AC();
    if (ctx.state === 'suspended') ctx.resume();
    const buf = ctx.createBuffer(1, 1, 22050);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.start(0);
  } catch { /* audio not available */ }
}

function beep(at, freq, len) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'square';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(0.9, at + 0.01);
  gain.gain.setValueAtTime(0.9, at + len - 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + len);
  osc.connect(gain).connect(ctx.destination);
  osc.start(at);
  osc.stop(at + len + 0.02);
  nodes.push(osc);
}

// Ring at a wall-clock time (ms since epoch) for `seconds`. Replaces anything already scheduled.
export function scheduleAt(epochMs, seconds = 90) {
  cancel();
  if (!ctx) unlockAudio();
  if (!ctx) return;
  const start = ctx.currentTime + Math.max(0, (epochMs - Date.now()) / 1000);
  for (let s = 0; s < seconds; s += 1) {
    const t = start + s;
    beep(t, 1320, 0.12);
    beep(t + 0.18, 1320, 0.12);
    beep(t + 0.36, 1760, 0.18);
  }
}

export function ring(seconds = 90) {
  scheduleAt(Date.now(), seconds);
  if (navigator.vibrate) navigator.vibrate([400, 200, 400, 200, 800]);
}

// A short, softer chime (end of the reflection time).
export function chime() {
  if (!ctx) return;
  const t = ctx.currentTime;
  beep(t, 880, 0.15);
  beep(t + 0.25, 1175, 0.25);
}

export function cancel() {
  nodes.forEach((n) => { try { n.stop(); } catch { /* already stopped */ } });
  nodes = [];
}

export const stop = cancel;
