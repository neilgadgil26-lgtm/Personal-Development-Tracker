// Recall: today's questions (written by the 2am Claude task into the Recall Doc), one at a time,
// with click-to-reveal answers. Each question returns 1, 3 and 7 days after it was learnt.
// A missed question comes back again in the same sitting (after one other question, or straight
// away if there's nothing else) until you get it. You can delete a question, saying why; deletions
// go to the recall repo so the nightly routine learns what not to write.
// "Generate now" opens Claude with the daily prompt ready to send, for when you want questions sooner.
import { store } from '../core/store.js';
import { esc, dayKey, toast } from '../core/ui.js';
import { dueToday, countDueOn, addDays } from '../logic/recall.js';
import { recallBank, syncNow, onStatusChange } from '../sync/sync.js';
import { isConnected } from '../sync/google-auth.js';
import { repoImageUrl, wikiImageUrl } from '../sync/github-bridge.js';

let root = null;
let revealed = false;
let deleting = false;
let session = { right: 0, missed: 0 }; // today's tally, kept with the retry state
let unsub = null;

export const DELETE_REASONS = ['Too easy', 'Unclear or ambiguous', 'Not worth knowing', 'Answer is wrong', 'Too many like it'];

// Missed questions waiting to be asked again today: { day, n, items: [{ id, at }] }.
// n counts answers given today; a retry is asked once n reaches its `at`.
const RETRY_KEY = 'pdt.recallRetry';
function retryState() {
  const r = JSON.parse(localStorage.getItem(RETRY_KEY) || 'null');
  return r && r.day === dayKey() ? { right: 0, missed: 0, ...r } : { day: dayKey(), n: 0, items: [], right: 0, missed: 0 };
}
function saveRetry(r) { localStorage.setItem(RETRY_KEY, JSON.stringify(r)); }
export function retriesLeft() {
  const ids = new Set(recallBank().map((q) => q.id));
  return retryState().items.filter((it) => ids.has(it.id)).length;
}

// The question to show now: a retry that's ready, else the next due one, else any retry left.
function current() {
  const bank = recallBank();
  const due = dueToday(bank, reviewsById(), dayKey());
  const r = retryState();
  const retries = r.items.map((it) => ({ ...it, q: bank.find((q) => q.id === it.id) })).filter((it) => it.q);
  const ready = retries.find((it) => it.at <= r.n);
  const pick = ready || (due.length ? null : retries[0]);
  const q = pick ? { ...pick.q, retry: true } : due[0] || null;
  return { q, left: due.length + retries.length, bank };
}

export function render(el) {
  root = el;
  revealed = false;
  deleting = false;
  const r0 = retryState();
  session = { right: r0.right, missed: r0.missed };
  draw();
  root.addEventListener('click', onClick);
  unsub = onStatusChange(() => { if (!revealed) draw(); });
}

export function destroy() {
  if (unsub) unsub();
}

function reviewsById() {
  return Object.fromEntries((store.data.recall || []).map((r) => [r.id, r.reviews || []]));
}

function draw() {
  const today = dayKey();
  const { q, left, bank } = current();
  const done = session.right + session.missed;

  root.innerHTML = `
    <h1>Recall</h1>
    ${!isConnected() ? '<p class="muted">Connect Google in Settings to get your questions.</p>' : ''}
    ${q ? `
      <p class="muted">${left} to go today${done ? ` · ${session.right} got, ${session.missed} missed` : ''}</p>
      <div class="card recall-card">
        <div class="run-cat">${esc(q.category || 'Recall')} · learnt ${esc(niceDate(q.learnt))}</div>
        ${q.retry ? '<div class="recall-retry">Missed earlier, try again</div>' : ''}
        ${q.image ? '<div class="recall-img" id="qimg"><span class="muted small">Loading picture…</span></div>' : ''}
        <div class="recall-q">${esc(q.question)}</div>
        ${revealed ? `
          <div class="answer recall-a">${esc(q.answer)}</div>
          <div class="row" style="margin-top:12px">
            <button class="btn btn-danger" style="flex:1" data-act="missed">Missed it</button>
            <button class="btn btn-primary" style="flex:1" data-act="got">Got it</button>
          </div>` : `
          <button class="btn btn-primary btn-block btn-big" data-act="reveal" style="margin-top:14px">Show answer</button>`}
        ${deleting ? `
          <div class="recall-delete">
            <div class="small"><strong>Why delete it?</strong> Claude uses this to write better questions.</div>
            <div class="chips">
              ${DELETE_REASONS.map((r) => `<button class="btn" data-del="${esc(r)}">${esc(r)}</button>`).join('')}
              <button class="btn btn-ghost" data-del="">No reason</button>
            </div>
            <button class="btn btn-ghost btn-block" data-act="keep">Keep it</button>
          </div>` : `
          <button class="btn btn-ghost btn-block small" data-act="delete" style="margin-top:8px">Delete this question</button>`}
      </div>
      <p class="muted small">Say or think your answer first, then check.</p>
    ` : `
      <div class="card center">
        <h3>${done ? 'All done for today' : 'Nothing due right now'}</h3>
        ${done ? `<p>${session.right} got, ${session.missed} missed.</p>` : ''}
        <p class="muted small">${tomorrowLine(bank, today)}</p>
      </div>
    `}
    <div class="stack" style="margin-top:18px">
      <button class="btn btn-block" data-act="check">Check for new questions</button>
      <a class="btn btn-ghost btn-block" href="https://claude.ai/code/routines" target="_blank" rel="noopener">Make questions now (opens Claude)</a>
      <p class="muted small">Claude writes new questions every night at 2am from your reflections. To get them sooner, open your Lock In routine and tap “Run now”, then come back and tap “Check for new questions”. Questions from today come back tomorrow.</p>
    </div>
  `;
  if (q?.image) showImage(q.image);
}

let imgUrl = null;
async function showImage(src) {
  const box = root.querySelector('#qimg');
  if (!box) return;
  let url = /^https?:\/\//.test(src) ? src : null;
  if (!url) {
    try { url = src.startsWith('wiki:') ? await wikiImageUrl(src) : await repoImageUrl(src); } catch { url = null; }
    if (imgUrl) URL.revokeObjectURL(imgUrl);
    imgUrl = url;
  }
  if (!root.contains(box)) return;
  box.innerHTML = url
    ? `<img src="${esc(url)}" alt="Picture for this question" />`
    : '<span class="muted small">Couldn’t load the picture. Check your connection.</span>';
  const img = box.querySelector('img');
  if (img) img.onerror = () => { box.innerHTML = '<span class="muted small">Couldn’t load the picture.</span>'; };
}

function tomorrowLine(bank, today) {
  if (!bank.length) return 'Your first questions arrive the morning after your first reflection.';
  const n = countDueOn(bank, addDays(today, 1));
  return n ? `${n} question${n === 1 ? '' : 's'} due tomorrow.` : 'None due tomorrow yet.';
}

function niceDate(day) {
  return new Date(`${day}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}

function recallRecord(d, id) {
  d.recall = d.recall || [];
  let rec = d.recall.find((r) => r.id === id);
  if (!rec) { rec = { id, reviews: [] }; d.recall.push(rec); }
  return rec;
}

function record(gotIt) {
  const { q } = current();
  if (!q) return;
  store.update((d) => {
    recallRecord(d, q.id).reviews.push({ date: dayKey(), gotIt, ...(q.retry ? { retry: true } : {}) });
  });
  const r = retryState();
  r.items = r.items.filter((it) => it.id !== q.id);
  if (!gotIt) r.items.push({ id: q.id, at: r.n + 2 }); // back after one other question
  r.n += 1;
  if (gotIt) r.right += 1; else r.missed += 1;
  saveRetry(r);
  session = { right: r.right, missed: r.missed };
  revealed = false;
  draw();
}

function deleteQuestion(reason) {
  const { q } = current();
  if (!q) return;
  store.update((d) => {
    recallRecord(d, q.id).deleted = {
      date: dayKey(), reason, question: q.question, answer: q.answer, category: q.category, entry: q.entry, image: q.image,
    };
  });
  const r = retryState();
  r.items = r.items.filter((it) => it.id !== q.id);
  saveRetry(r);
  deleting = false;
  revealed = false;
  toast('Deleted. It won’t be asked again.');
  draw();
}

function onClick(e) {
  const act = e.target.closest('[data-act]')?.dataset.act;
  const del = e.target.closest('[data-del]');
  if (del) { deleteQuestion(del.dataset.del); return; }
  if (act === 'delete') { deleting = true; draw(); }
  if (act === 'keep') { deleting = false; draw(); }
  if (act === 'reveal') { revealed = true; draw(); }
  if (act === 'got') record(true);
  if (act === 'missed') record(false);
  if (act === 'check') {
    if (!isConnected()) { toast('Connect Google in Settings first'); return; }
    toast('Checking…');
    syncNow().then(draw);
  }
}
