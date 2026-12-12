// Small shared UI helpers: escaping, time formatting/parsing, dates, toasts, ids.

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

export function uid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

// 95 -> "1h 35m", 60 -> "1h", 5 -> "5m"
export function formatMinutes(min) {
  const m = Math.round(Number(min) || 0);
  const h = Math.floor(Math.abs(m) / 60);
  const r = Math.abs(m) % 60;
  const sign = m < 0 ? '-' : '';
  if (h && r) return `${sign}${h}h ${r}m`;
  if (h) return `${sign}${h}h`;
  return `${sign}${r}m`;
}

// Accepts "90", "90m", "1h30", "1h 30m", "1:30", "2h", "1.5h". Returns whole minutes or null.
export function parseMinutes(text) {
  const t = String(text ?? '').trim().toLowerCase().replace(/\s+/g, '');
  if (!t) return null;
  let m;
  if ((m = t.match(/^(\d+):(\d{1,2})$/))) return +m[1] * 60 + +m[2];
  if ((m = t.match(/^(\d+(?:\.\d+)?)h(?:(\d+)m?)?$/))) return Math.round(parseFloat(m[1]) * 60) + (+m[2] || 0);
  if ((m = t.match(/^(\d+)m?$/))) return +m[1];
  return null;
}

// Milliseconds -> "mm:ss" or "h:mm:ss"
export function formatClock(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

// Local calendar date as YYYY-MM-DD.
export function dayKey(date = new Date()) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function toast(message, ms = 2200) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), ms);
}

export function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}
