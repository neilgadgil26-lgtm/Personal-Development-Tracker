// Recall bridge: a private GitHub repo that the nightly Claude routine can read and write,
// so the routine needs no Google connectors and the laptop can be off.
//
//   main branch:          journal/YYYY-MM-DD/<entry id>.md   (one file per reflection, written by the app)
//                         journal/YYYY-MM-DD/<entry id>-1.jpg (its note photos)
//                         feedback/deleted/<date>-<id>.md     (questions you deleted, and why)
//   claude/recall branch: recall.md                           (questions, written by the routine)
//
// The token is a fine-grained GitHub token limited to that one repo (Contents: read and write).
import { store } from '../core/store.js';
import { getPhoto } from '../core/photo-store.js';
import { getAccessToken } from './google-auth.js';

// A photo taken on the other device (or on another web address) isn't in this device's storage,
// but it is in the Drive photos folder: fetch it from there.
async function photoFromDrive(id) {
  const driveId = (store.data.photos || []).find((p) => p.id === id)?.driveId;
  if (!driveId) return null;
  try {
    const res = await fetch(`https://www.googleapis.com/drive/v3/files/${driveId}?alt=media`, {
      headers: { Authorization: `Bearer ${await getAccessToken()}` },
    });
    return res.ok ? await res.blob() : null;
  } catch {
    return null;
  }
}

export const RECALL_BRANCH = 'claude/recall';

export function bridgeConfig() {
  const b = store.data.settings.recallBridge || {};
  return b.repo && b.token ? b : null;
}

async function gh(path, opts = {}) {
  const { repo, token } = bridgeConfig();
  const res = await fetch(`https://api.github.com/repos/${repo}${path}`, {
    ...opts,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
      ...(opts.headers || {}),
    },
  });
  if (res.status === 401 || res.status === 403) throw new Error('GitHub token was refused. Check it in Settings.');
  return res;
}

const b64FromText = (text) => {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  bytes.forEach((x) => { bin += String.fromCharCode(x); });
  return btoa(bin);
};
const textFromB64 = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
const b64FromBlob = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(',')[1]);
  r.onerror = reject;
  r.readAsDataURL(blob);
});

// Creates a file; an existing file is left as it is.
async function createFile(path, contentB64, message) {
  const res = await gh(`/contents/${path}`, { method: 'PUT', body: JSON.stringify({ message, content: contentB64, branch: 'main' }) });
  if (res.ok || res.status === 422) return; // 422: already there from an earlier, interrupted run
  throw new Error(`GitHub upload failed (${res.status})`);
}

// Pushes reflections not yet in the repo. entryText(session, block) is the Journal Doc's text format.
// Photos come from this device, or from Drive if they were taken elsewhere.
export async function pushNewEntries(entryText) {
  const done = new Set(store.data.bridged || []);
  for (const s of store.data.sessions) {
    for (const b of s.blocks) {
      if (!b.reflection || done.has(b.id)) continue;
      const photos = [];
      let missing = false;
      for (const id of b.reflection.photos || []) {
        const blob = (await getPhoto(id))?.blob || await photoFromDrive(id);
        if (blob) photos.push(blob); else missing = true;
      }
      if (missing) continue;
      const dir = `journal/${s.date}`;
      let text = entryText(s, b);
      photos.forEach((_, i) => { text += `Photo: ${b.id}-${i + 1}.jpg\n`; });
      for (let i = 0; i < photos.length; i += 1) {
        await createFile(`${dir}/${b.id}-${i + 1}.jpg`, await b64FromBlob(photos[i]), `Photo for ${s.date}`);
      }
      await createFile(`${dir}/${b.id}.md`, b64FromText(text), `Reflection ${s.date}`);
      store.update((d) => { d.bridged = [...new Set([...(d.bridged || []), b.id])]; });
    }
  }
}

// Questions you deleted, with why, so the nightly routine can learn what not to write.
// One file each: feedback/deleted/<date>-<question id>.md on main.
export async function pushDeletions() {
  const done = new Set(store.data.bridged || []);
  for (const r of store.data.recall || []) {
    const del = r.deleted;
    if (!del || done.has(`del:${r.id}`)) continue;
    const lines = [
      `Deleted: ${del.date}`,
      `Reason: ${del.reason || 'none given'}`,
      `Q: ${del.question || ''}`,
      `A: ${del.answer || ''}`,
      `Category: ${del.category || ''}`,
      `Entry: ${del.entry || ''}`,
    ];
    if (del.image) lines.push(`Image: ${del.image}`);
    await createFile(`feedback/deleted/${del.date}-${r.id}.md`, b64FromText(`${lines.join('\n')}\n`), `Deleted question ${del.date}`);
    store.update((d) => { d.bridged = [...new Set([...(d.bridged || []), `del:${r.id}`])]; });
  }
}

// A picture for a recall question: a path in the repo (questions branch first, then main).
// Kept in the browser's cache so it still shows offline.
const IMAGE_CACHE = 'lockin-recall-images';
export async function repoImageUrl(path) {
  const key = `https://lockin.local/${path}`;
  const cache = await caches.open(IMAGE_CACHE).catch(() => null);
  const hit = cache && await cache.match(key);
  if (hit) return URL.createObjectURL(await hit.blob());
  if (!bridgeConfig()) return null;
  const clean = path.replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/');
  for (const ref of [RECALL_BRANCH, 'main']) {
    const res = await gh(`/contents/${clean}?ref=${encodeURIComponent(ref)}`, { headers: { Accept: 'application/vnd.github.raw+json' } });
    if (res.ok) {
      const blob = await res.blob();
      if (cache) await cache.put(key, new Response(blob)).catch(() => {});
      return URL.createObjectURL(blob);
    }
    if (res.status !== 404) break;
  }
  return null;
}

// A picture named by Wikipedia article: "wiki:Avro_Lancaster" is the English article's main picture;
// "wiki:Avro_Lancaster#2", "#3"... are the main pictures of the same article in other languages,
// which are usually different photos of the same thing. The nightly routine can't reach Wikipedia,
// so it names the article and the app fetches the picture here.
const WIKI_LANGS = ['de', 'fr', 'it', 'es', 'nl', 'pl', 'ja', 'ru', 'pt', 'sv'];

async function leadImage(lang, title) {
  const res = await fetch(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`);
  if (!res.ok) return null;
  const s = await res.json();
  const original = s.originalimage?.source;
  if (!original || /\.svg/i.test(original)) return null;
  const thumb = s.thumbnail?.source;
  // Wikimedia only serves set thumbnail widths; 960px is plenty for a phone.
  const url = thumb && /\/\d+px-/.test(thumb) && (s.originalimage.width || 0) > 960
    ? thumb.replace(/\/\d+px-/, '/960px-') : original;
  return { url, file: decodeURIComponent(original.split('/').pop()) };
}

export async function wikiImageUrl(ref) {
  const m = ref.match(/^wiki:([^#]+)(?:#(\d+))?$/);
  if (!m) return null;
  const title = m[1].trim().replace(/ /g, '_');
  const n = Math.max(1, Number(m[2] || 1));
  const key = `https://lockin.local/wiki/${encodeURIComponent(title)}/${n}`;
  const cache = await caches.open(IMAGE_CACHE).catch(() => null);
  const hit = cache && await cache.match(key);
  if (hit) return URL.createObjectURL(await hit.blob());

  let pick = null;
  const first = await leadImage('en', title);
  if (n === 1) {
    pick = first;
  } else {
    const q = await (await fetch(`https://en.wikipedia.org/w/api.php?action=query&prop=langlinks&lllimit=500&format=json&origin=*&titles=${encodeURIComponent(title)}`)).json();
    const links = Object.values(q.query?.pages || {})[0]?.langlinks || [];
    const seen = new Set(first ? [first.file] : []);
    let count = 1;
    for (const lang of WIKI_LANGS) {
      const link = links.find((l) => l.lang === lang);
      if (!link) continue;
      const img = await leadImage(lang, link['*']).catch(() => null);
      if (!img || seen.has(img.file)) continue;
      seen.add(img.file);
      count += 1;
      if (count === n) { pick = img; break; }
    }
  }
  if (!pick) return null;
  try {
    const res = await fetch(pick.url);
    if (!res.ok) return null;
    const blob = await res.blob();
    if (cache) await cache.put(key, new Response(blob)).catch(() => {});
    return URL.createObjectURL(blob);
  } catch {
    return pick.url; // shown directly if it can't be saved for offline
  }
}

// recall.md from the routine's branch (or main, if the routine was allowed to push there).
export async function readRecallText() {
  for (const ref of [RECALL_BRANCH, 'main']) {
    const res = await gh(`/contents/recall.md?ref=${encodeURIComponent(ref)}`);
    if (res.ok) return textFromB64((await res.json()).content);
    if (res.status !== 404) throw new Error(`GitHub read failed (${res.status})`);
  }
  return '';
}

export async function testBridge() {
  const res = await gh('');
  if (!res.ok) throw new Error(res.status === 404 ? 'Repo not found. Check the name and that the token can see it.' : `GitHub said ${res.status}`);
  const repo = await res.json();
  if (!repo.private) throw new Error('That repo is public. Your reflections must go to a PRIVATE repo.');
  return repo.full_name;
}
