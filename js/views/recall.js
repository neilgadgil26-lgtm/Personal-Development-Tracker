// Recall: today's questions (written by the 2am Claude task into the Recall Doc), one at a time,
// with click-to-reveal answers. Each question returns 1, 3 and 7 days after it was learnt.
// "Generate now" opens Claude with the daily prompt ready to send, for when you want questions sooner.
import { store } from '../core/store.js';
import { esc, dayKey, toast } from '../core/ui.js';
import { dueToday, countDueOn, addDays } from '../logic/recall.js';
import { recallBank, syncNow, onStatusChange } from '../sync/sync.js';
import { isConnected } from '../sync/google-auth.js';
import { repoImageUrl, wikiImageUrl } from '../sync/github-bridge.js';

let root = null;
let revealed = false;
let session = { right: 0, missed: 0 };
let unsub = null;

export function render(el) {
  root = el;
  revealed = false;
  session = { right: 0, missed: 0 };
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
  const bank = recallBank();
  const due = dueToday(bank, reviewsById(), today);
  const q = due[0];
  const done = session.right + session.missed;

  root.innerHTML = `
    <h1>Recall</h1>
    ${!isConnected() ? '<p class="muted">Connect Google in Settings to get your questions.</p>' : ''}
    ${q ? `
      <p class="muted">${due.length} to go today${done ? ` · ${session.right} got, ${session.missed} missed` : ''}</p>
      <div class="card recall-card">
        <div class="run-cat">${esc(q.category || 'Recall')} · learnt ${esc(niceDate(q.learnt))}</div>
        ${q.image ? '<div class="recall-img" id="qimg"><span class="muted small">Loading picture…</span></div>' : ''}
        <div class="recall-q">${esc(q.question)}</div>
        ${revealed ? `
          <div class="answer recall-a">${esc(q.answer)}</div>
          <div class="row" style="margin-top:12px">
            <button class="btn btn-danger" style="flex:1" data-act="missed">Missed it</button>
            <button class="btn btn-primary" style="flex:1" data-act="got">Got it</button>
          </div>` : `
          <button class="btn btn-primary btn-block btn-big" data-act="reveal" style="margin-top:14px">Show answer</button>`}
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

function record(gotIt) {
  const q = dueToday(recallBank(), reviewsById(), dayKey())[0];
  if (!q) return;
  store.update((d) => {
    d.recall = d.recall || [];
    let rec = d.recall.find((r) => r.id === q.id);
    if (!rec) { rec = { id: q.id, reviews: [] }; d.recall.push(rec); }
    rec.reviews.push({ date: dayKey(), gotIt });
  });
  if (gotIt) session.right += 1; else session.missed += 1;
  revealed = false;
  draw();
}

function onClick(e) {
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (act === 'reveal') { revealed = true; draw(); }
  if (act === 'got') record(true);
  if (act === 'missed') record(false);
  if (act === 'check') {
    if (!isConnected()) { toast('Connect Google in Settings first'); return; }
    toast('Checking…');
    syncNow().then(draw);
  }
}
