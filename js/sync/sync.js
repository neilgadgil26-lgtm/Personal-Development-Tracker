// Keeps this device and the Google Docs in step.
// Each sync: read the Data Doc -> merge with this device (logic/merge.js) -> upload new note photos
// -> add new reflections to the Journal Doc -> write the merged copy back.
// Runs on open, when the app comes back to the front, when the connection returns, and a few seconds
// after any change. Offline or signed out, changes simply wait on the device.
import { store } from '../core/store.js';
import { mergeData, forRemote } from '../logic/merge.js';
import { isConnected, hasValidToken, onAuthChange } from './google-auth.js';
import { ensureFiles, readData, writeData, appendText, readText } from './docs-store.js';
import { parseRecallDoc } from '../logic/recall.js';
import { uploadPhoto, placeInJournal } from './photos.js';
import { blockMinutes } from '../logic/stats.js';
import { formatMinutes } from '../core/ui.js';
import { bridgeConfig, pushNewEntries, pushDeletions, readRecallText } from './github-bridge.js';

export const RECALL_BANK_KEY = 'pdt.recallBank';
// Today's question bank, without the questions you deleted.
export function recallBank() {
  const deleted = new Set((store.data?.recall || []).filter((r) => r.deleted).map((r) => r.id));
  return JSON.parse(localStorage.getItem(RECALL_BANK_KEY) || '[]').filter((q) => !deleted.has(q.id));
}

let state = 'signed-out';
let lastSynced = null;
let lastError = '';
let bridgeError = '';
export const bridgeStatus = () => bridgeError;
let timer = null;
let running = false;
let again = false;
const listeners = new Set();

function set(s, err = '') {
  state = s;
  lastError = err;
  listeners.forEach((fn) => fn());
}

export function onStatusChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function startSync() {
  store.subscribe((_, meta) => { if (!meta?.fromSync) schedule(3000); });
  onAuthChange(() => schedule(0));
  window.addEventListener('online', () => schedule(0));
  window.addEventListener('offline', () => set('offline'));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && (!lastSynced || Date.now() - lastSynced > 30000)) schedule(0);
  });
  schedule(0);
}

export function schedule(ms) {
  clearTimeout(timer);
  timer = setTimeout(syncNow, ms);
}

export async function syncNow() {
  if (running) { again = true; return; }
  if (!isConnected()) { set('signed-out'); return; }
  if (!navigator.onLine) { set('offline'); return; }
  if (!hasValidToken()) { set('reconnect'); return; }
  running = true;
  set('syncing');
  try {
    const files = await ensureFiles();
    const remote = await readData(files.data);
    const merged = mergeData(store.data, remote);
    if (JSON.stringify(merged) !== JSON.stringify(store.data)) store.replaceAll(merged, { fromSync: true });

    await uploadNewPhotos(files.photos);
    await journalNewReflections(files.journal);

    // Questions Claude wrote (Recall Doc, and recall.md in the private repo):
    // cached on the device so recall works offline.
    let recallText = await readText(files.recall);
    if (bridgeConfig()) {
      try {
        await pushNewEntries(entryText);
        await pushDeletions();
        recallText += `\n---\n${await readRecallText()}`;
        bridgeError = '';
      } catch (e) {
        bridgeError = e.message;
      }
    }
    localStorage.setItem(RECALL_BANK_KEY, JSON.stringify(parseRecallDoc(recallText)));

    const outgoing = forRemote(store.data);
    if (!remote || store.isDirty() || stable(outgoing) !== stable(remote)) {
      await writeData(files.data, outgoing);
    }
    store.clearDirty();
    lastSynced = Date.now();
    set('synced');
  } catch (e) {
    if (e.auth) set('reconnect');
    else if (!navigator.onLine) set('offline');
    else set('error', e.message);
  } finally {
    running = false;
    if (again) { again = false; schedule(500); }
  }
}

async function uploadNewPhotos(folderId) {
  const known = new Map((store.data.photos || []).map((p) => [p.id, p]));
  const todo = [];
  store.data.sessions.forEach((s) => s.blocks.forEach((b) => (b.reflection?.photos || []).forEach((id) => {
    if (!known.get(id)?.driveId) todo.push({ id, blockId: b.id });
  })));
  for (const p of todo) {
    const driveId = await uploadPhoto(p.id, folderId); // null if the photo was taken on another device
    if (driveId) {
      store.update((d) => {
        d.photos = (d.photos || []).filter((x) => x.id !== p.id);
        d.photos.push({ id: p.id, driveId, blockId: p.blockId });
      });
    }
  }
}

export function entryText(s, b) {
  const date = new Date(`${s.date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const name = [b.categoryName, b.subcategoryName].filter(Boolean).join(' · ');
  const lines = [
    '────────────────────',
    `${date} · ${name} · ${formatMinutes(blockMinutes(b))}${s.type === 'extra' ? ' · extra' : ''}`,
  ];
  if (b.description) lines.push(`Task: ${b.description}`);
  b.reflection.answers.filter((a) => a.answer).forEach((a) => lines.push(`Q: ${a.question}`, `A: ${a.answer}`));
  const r = Object.entries(b.reflection.ratings || {});
  if (r.length) lines.push(`Ratings: ${r.map(([m, l]) => `${m}: ${l}`).join('; ')}`);
  if (b.reflection.quizHow) lines.push(`Quiz me: ${b.reflection.quizHow}`);
  lines.push(`[entry ${b.id}]`);
  return `${lines.join('\n')}\n`;
}

async function journalNewReflections(journalId) {
  const done = new Set(store.data.journaled || []);
  const photoMap = new Map((store.data.photos || []).map((p) => [p.id, p.driveId]));
  const entries = [];
  store.data.sessions.forEach((s) => s.blocks.forEach((b) => {
    if (!b.reflection || done.has(b.id)) return;
    const ids = b.reflection.photos || [];
    if (ids.some((id) => !photoMap.get(id))) return; // wait until its photos are uploaded
    entries.push({ s, b, driveIds: ids.map((id) => photoMap.get(id)) });
  }));
  for (const { s, b, driveIds } of entries) {
    await appendText(journalId, entryText(s, b));
    for (const driveId of driveIds) await placeInJournal(journalId, driveId);
    store.update((d) => { d.journaled = [...new Set([...(d.journaled || []), b.id])]; });
  }
}

// JSON with sorted keys, so two copies of the same data compare equal.
function stable(v) {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}`;
  }
  return JSON.stringify(v ?? null);
}

export function status() {
  switch (state) {
    case 'synced': return `Synced ${new Date(lastSynced).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
    case 'syncing': return 'Syncing…';
    case 'offline': return 'Offline, saved on device';
    case 'reconnect': return 'Tap to reconnect Google';
    case 'error': return 'Sync problem, saved on device';
    default: return 'Saved on this device';
  }
}

export function statusState() { return { state, lastSynced, lastError }; }
