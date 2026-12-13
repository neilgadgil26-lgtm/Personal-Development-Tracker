// "Add something extra": log something done outside a timed session (e.g. watching a film).
// Not part of planning or the target ratios, and kept separate in History, but what you learnt
// still feeds the next-day recall questions with spaced repetition.
import { store } from '../core/store.js';
import { go } from '../core/router.js';
import { esc, parseMinutes, toast, uid, dayKey } from '../core/ui.js';
import { EXTRA_CATEGORY_ID, EXTRA_CATEGORY_NAME, EXTRA_LEARNT_QUESTION, QUIZ_HOW_QUESTION, QUIZ_HOW_HINT } from '../core/defaults.js';
import { savePhoto, deletePhoto, compressImage } from '../core/photo-store.js';

let root = null;
let photos = [];        // [{ id, url }] added on this screen
let pendingPhotos = 0;

export function render(el) {
  root = el;
  photos = [];
  pendingPhotos = 0;
  const subs = store.data.settings.subcategories.filter((s) => s.categoryId === EXTRA_CATEGORY_ID);
  root.innerHTML = `
    <h1>Add something extra</h1>
    <p class="muted">For things outside a session, like watching a film. Kept separate from your main time, but you’ll still be quizzed on it.</p>
    <div class="card">
      <label>Sub-category</label>
      ${subs.length ? `
        <select name="sub">
          ${subs.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}
          <option value="__new">+ New sub-category…</option>
        </select>
        <input name="newsub" placeholder="New sub-category name" style="margin-top:8px;display:none" />
      ` : '<input name="newsub" placeholder="e.g. Film (saved for next time)" />'}

      <label>What exactly was it?</label>
      <input name="desc" placeholder="e.g. Oppenheimer" />

      <label>Time spent</label>
      <input name="mins" class="time-input" placeholder="2h" />

      <label>${esc(EXTRA_LEARNT_QUESTION)}</label>
      <textarea name="learnt" placeholder="Type or tap the mic on your keyboard to dictate"></textarea>
      <label class="btn" style="margin-top:8px;width:auto">
        Add photo of notes
        <input type="file" accept="image/*" multiple data-photo hidden />
      </label>
      <div class="photos" id="photos"></div>

      <label>${esc(QUIZ_HOW_QUESTION)}</label>
      <textarea name="quizhow" placeholder="${esc(QUIZ_HOW_HINT)}"></textarea>

      <label>When</label>
      <input name="date" type="date" value="${dayKey()}" max="${dayKey()}" />
      <button class="btn btn-primary btn-block btn-big" data-act="save" style="margin-top:14px">Save</button>
    </div>
  `;
  root.addEventListener('change', (e) => {
    if (e.target.matches('[data-photo]')) { addPhotos(e.target); return; }
    if (e.target.name === 'sub') root.querySelector('[name=newsub]').style.display = e.target.value === '__new' ? '' : 'none';
  });
  root.addEventListener('click', (e) => {
    const rm = e.target.closest('[data-rmphoto]');
    if (rm) {
      const p = photos.find((x) => x.id === rm.dataset.rmphoto);
      URL.revokeObjectURL(p.url);
      deletePhoto(p.id);
      photos = photos.filter((x) => x !== p);
      drawPhotos();
      return;
    }
    if (e.target.closest('[data-act=save]')) save();
  });
}

export function destroy() {
  photos.forEach((p) => URL.revokeObjectURL(p.url));
}

async function addPhotos(input) {
  const files = [...input.files];
  input.value = '';
  pendingPhotos += files.length;
  for (const file of files) {
    try {
      const blob = await compressImage(file);
      const id = uid();
      await savePhoto({ id, blob, blockId: null, createdAt: new Date().toISOString(), uploaded: false });
      photos.push({ id, url: URL.createObjectURL(blob) });
    } catch {
      toast('Couldn’t read that photo');
    }
    pendingPhotos -= 1;
  }
  drawPhotos();
}

function drawPhotos() {
  root.querySelector('#photos').innerHTML = photos.map((p) => `
    <div class="ph"><img src="${p.url}" alt="Note photo" /><button data-rmphoto="${esc(p.id)}" aria-label="Remove photo">✕</button></div>`).join('');
}

function save() {
  const val = (n) => root.querySelector(`[name=${n}]`)?.value.trim() || '';
  const sel = root.querySelector('[name=sub]');
  const newName = val('newsub');
  const minutes = parseMinutes(val('mins'));
  const learnt = val('learnt');
  const date = val('date') || dayKey();

  let subcategoryId = sel && sel.value !== '__new' ? sel.value : null;
  if (!subcategoryId && !newName) { toast('Pick or name a sub-category'); return; }
  if (!val('desc')) { toast('Say what it was'); return; }
  if (!minutes) { toast('Enter the time spent, like 2h or 45'); return; }
  if (!learnt) { toast('Write what you learnt, so you can be quizzed on it'); return; }
  if (pendingPhotos > 0) { toast('Still adding your photo, one moment'); return; }

  store.update((d) => {
    if (!subcategoryId) {
      const existing = d.settings.subcategories.find(
        (s) => s.categoryId === EXTRA_CATEGORY_ID && s.name.toLowerCase() === newName.toLowerCase(),
      );
      subcategoryId = existing?.id || uid();
      if (!existing) d.settings.subcategories.push({ id: subcategoryId, categoryId: EXTRA_CATEGORY_ID, name: newName });
    }
    const subName = d.settings.subcategories.find((s) => s.id === subcategoryId).name;
    const now = new Date().toISOString();
    // Stored as a one-block session of type "extra", so History and recall read it like any other block.
    d.sessions.push({
      id: uid(),
      type: 'extra',
      date,
      createdAt: now,
      endedAt: now,
      status: 'complete',
      availableMinutes: null,
      blocks: [{
        id: uid(),
        kind: 'subtask',
        categoryId: EXTRA_CATEGORY_ID,
        categoryName: EXTRA_CATEGORY_NAME,
        subcategoryId,
        subcategoryName: subName,
        description: val('desc'),
        status: 'done',
        workMs: minutes * 60000,
        overspillMs: 0,
        reflectMs: 0,
        reflection: { answers: [{ question: EXTRA_LEARNT_QUESTION, answer: learnt }], photos: photos.map((p) => p.id), ratings: {}, ...(val('quizhow') ? { quizHow: val('quizhow') } : {}) },
      }],
      breaks: [],
      runtime: { index: 1, phase: 'done' },
    });
  });
  toast('Saved. You’ll be quizzed on it.');
  go('home');
}
