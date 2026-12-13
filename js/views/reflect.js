// Reflection: the exact core question, the overspill question if the block ran over, the knowledge
// question with photo upload (not for Music, or any category with it switched off), the category's own
// questions, and the 4-level ratings. Answers can be dictated with the keyboard's microphone.
// Typing is saved as you go, so a refresh doesn't lose it.
import { store } from '../core/store.js';
import { go } from '../core/router.js';
import { esc, formatClock, toast, uid } from '../core/ui.js';
import { RATING_LEVELS, QUIZ_HOW_QUESTION, QUIZ_HOW_HINT } from '../core/defaults.js';
import * as S from '../logic/session.js';
import { questionsFor } from '../logic/reflection.js';
import { elapsedMs, createTicker } from '../timer/timer.js';
import * as alarm from '../timer/alarm.js';
import { keepAwake } from '../timer/wakelock.js';
import { savePhoto, getPhoto, deletePhoto, compressImage } from '../core/photo-store.js';

let root = null;
let stopTicker = null;
let chimed = false;
let state = null; // { answers, ratings, photos }
let objectUrls = [];
let pendingPhotos = 0;

const draftKey = (blockId) => `pdt.reflectDraft.${blockId}`;

export function render(el) {
  root = el;
  chimed = false;
  const s = store.activeSession();
  const b = s && S.currentBlock(s);
  if (!s || !b || s.runtime.phase !== 'reflect') { go('run'); return; }
  keepAwake();
  state = JSON.parse(localStorage.getItem(draftKey(b.id)) || 'null') || { answers: {}, ratings: {}, photos: [] };
  draw(s, b);
  root.addEventListener('input', onInput);
  root.addEventListener('click', onClick);
  root.addEventListener('change', onFile);
  stopTicker = createTicker(updateTimer, 500);
}

export function destroy() {
  if (stopTicker) stopTicker();
  stopTicker = null;
  objectUrls.forEach((u) => URL.revokeObjectURL(u));
  objectUrls = [];
}

function saveDraft() {
  const b = S.currentBlock(store.activeSession());
  localStorage.setItem(draftKey(b.id), JSON.stringify(state));
}

function categoryOf(b) {
  return store.category(b.categoryId) || { name: b.categoryName, knowledgeQuestion: false, questions: [] };
}

function draw(s, b) {
  const qs = questionsFor(categoryOf(b), { overspilled: b.overspilled });
  const metrics = store.data.settings.ratingMetrics;
  const title = b.kind === 'subtask' ? `${b.categoryName} · ${b.subcategoryName}`
    : b.kind === 'category-reflection' ? `${b.categoryName} · open-time subtasks` : b.categoryName;

  root.innerHTML = `
    <div class="reflect-timer">
      <div class="run-cat">${esc(title)}</div>
      <div class="clock" id="rclock">--:--</div>
      <div class="phase-label small">reflection</div>
    </div>
    ${qs.map((q) => `
      <div class="card">
        <div class="q">${esc(q.text)}</div>
        <textarea data-q="${esc(q.key)}" placeholder="Type or tap the mic on your keyboard to dictate">${esc(state.answers[q.key] || '')}</textarea>
        ${q.photo ? `
          <label class="btn" style="margin-top:8px;width:auto">
            Add photo of notes
            <input type="file" accept="image/*" multiple data-photo hidden />
          </label>
          <div class="photos" id="photos"></div>` : ''}
      </div>`).join('')}
    <div class="card">
      <div class="q">${esc(QUIZ_HOW_QUESTION)}</div>
      <textarea data-q="quizHow" placeholder="${esc(QUIZ_HOW_HINT)}">${esc(state.answers.quizHow || '')}</textarea>
    </div>
    <div class="card">
      <h3>How did it go?</h3>
      <div class="ratings">
        ${metrics.map((m) => `
          <div>
            <div class="q" style="margin:8px 0 6px">${esc(m)}</div>
            <div class="rating-opts">
              ${RATING_LEVELS.map((lvl, i) => `
                <button data-metric="${esc(m)}" data-level="${esc(lvl)}" class="${state.ratings[m] === lvl ? `sel-${i}` : ''}">${esc(lvl)}</button>`).join('')}
            </div>
          </div>`).join('')}
      </div>
    </div>
    <button class="btn btn-primary btn-block btn-big" data-act="complete" style="margin-top:16px">Complete and move on</button>
  `;
  drawPhotos();
  updateTimer();
}

async function drawPhotos() {
  const box = root.querySelector('#photos');
  if (!box) return;
  objectUrls.forEach((u) => URL.revokeObjectURL(u));
  objectUrls = [];
  const items = await Promise.all(state.photos.map(async (id) => {
    const rec = await getPhoto(id);
    if (!rec) return '';
    const url = URL.createObjectURL(rec.blob);
    objectUrls.push(url);
    return `<div class="ph"><img src="${url}" alt="Note photo" /><button data-rmphoto="${esc(id)}" aria-label="Remove photo">✕</button></div>`;
  }));
  box.innerHTML = items.join('');
}

function updateTimer() {
  const s = store.activeSession();
  const b = s && S.currentBlock(s);
  const el = root?.querySelector('#rclock');
  if (!el || !b) return;
  const left = (b.reflectMinutes || 0) * 60000 - elapsedMs(s.runtime);
  if (left >= 0) {
    el.textContent = formatClock(left);
    el.classList.remove('over');
  } else {
    el.textContent = `+${formatClock(-left)}`;
    el.classList.add('over');
    if (!chimed) { chimed = true; alarm.chime(); }
  }
}

function onInput(e) {
  const key = e.target.dataset.q;
  if (!key) return;
  state.answers[key] = e.target.value;
  saveDraft();
}

async function onFile(e) {
  if (!e.target.matches('[data-photo]')) return;
  const files = [...e.target.files];
  e.target.value = '';
  const b = S.currentBlock(store.activeSession());
  pendingPhotos += files.length;
  for (const file of files) {
    try {
      const blob = await compressImage(file);
      const id = uid();
      await savePhoto({ id, blob, blockId: b.id, createdAt: new Date().toISOString(), uploaded: false });
      state.photos.push(id);
    } catch {
      toast('Couldn’t read that photo');
    }
    pendingPhotos -= 1;
  }
  saveDraft();
  drawPhotos();
}

function onClick(e) {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.metric) {
    state.ratings[t.dataset.metric] = t.dataset.level;
    saveDraft();
    t.parentElement.querySelectorAll('button').forEach((btn, i) => {
      btn.className = btn === t ? `sel-${i}` : '';
    });
    return;
  }
  if (t.dataset.rmphoto) {
    state.photos = state.photos.filter((id) => id !== t.dataset.rmphoto);
    deletePhoto(t.dataset.rmphoto);
    saveDraft();
    drawPhotos();
    return;
  }
  if (t.dataset.act === 'complete') complete();
}

function complete() {
  const s = store.activeSession();
  const b = S.currentBlock(s);
  const qs = questionsFor(categoryOf(b), { overspilled: b.overspilled });
  if (pendingPhotos > 0) { toast('Still adding your photo, one moment'); return; }
  if (!(state.answers.core || '').trim()) { toast('Answer the first question before moving on'); return; }
  const missing = store.data.settings.ratingMetrics.filter((m) => !state.ratings[m]);
  if (missing.length) { toast(`Rate ${missing.join(', ')}`); return; }

  const reflection = {
    answers: qs.map((q) => ({ question: q.text, answer: (state.answers[q.key] || '').trim() })),
    photos: [...state.photos],
    ratings: { ...state.ratings },
  };
  const quizHow = (state.answers.quizHow || '').trim();
  if (quizHow) reflection.quizHow = quizHow;
  store.update(() => S.completeReflection(s, reflection));
  localStorage.removeItem(draftKey(b.id));
  go('run');
}
