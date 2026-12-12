// Picks the motivational line shown before the 3-2-1 countdown (never the same one twice in a row).
import { MOTIVATION } from '../core/defaults.js';

const KEY = 'pdt.lastMotivation';

export function nextLine() {
  const last = localStorage.getItem(KEY);
  const pool = MOTIVATION.filter((l) => l !== last);
  const line = pool[Math.floor(Math.random() * pool.length)] || MOTIVATION[0];
  localStorage.setItem(KEY, line);
  return line;
}
