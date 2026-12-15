// "Log a past session": record a self-development session after it happened, then answer the
// same reflection questions as a live one, one activity at a time. It counts towards your main
// time and target ratios like any other session; it is just untimed.
import { store } from '../core/store.js';
import { go } from '../core/router.js';
import { esc, parseMinutes, toast, uid, dayKey } from '../core/ui.js';
import { EXTRA_CATEGORY_ID } from '../core/defaults.js';
import { retroSession, dropUnreflected } from '../logic/session.js';

let root = null;
let rows = [];

const blankRow = () => ({ key: uid(), categoryId: '', subcategoryId: '', newSub: '', description: '', mins: '' });

export function render(el) {
  root = el;
  const active = store.activeSession();
  if (active) {
    root.innerHTML = `
      <h1>Log a past session</h1>
      <div class="card">
        <p>${active.retro ? 'You have a logged session waiting for its reflection.' : 'A session is still running.'}
        Finish it first, then come back to log another.</p>
        <button class="btn btn-primary btn-block" data-act="resume">${active.retro ? 'Finish the reflection' : 'Resume current session'}</button>
        ${active.retro ? '<button class="btn btn-ghost btn-block" data-act="discard" style="margin-top:8px">Discard it and start a new one</button>' : ''}
      </div>`;
    root.addEventListener('click', (e) => {
      if (e.target.closest('[data-act=resume]')) go('run');
      if (e.target.closest('[data-act=discard]')) {
        const kept = active.blocks.filter((b) => b.status === 'done').length;
        const msg = kept
          ? `Discard it? The ${kept} activit${kept === 1 ? 'y' : 'ies'} you’ve already reflected on will be kept.`
          : 'Discard this logged session? Nothing from it will be saved.';
        if (!confirm(msg)) return;
        active.blocks.forEach((b) => localStorage.removeItem(`pdt.reflectDraft.${b.id}`));
        store.update((d) => { dropUnreflected(d, active.id); });
        go('log');
      }
    });
    return;
  }
  rows = [blankRow()];
  draw();
  root.addEventListener('change', onChange);
  root.addEventListener('input', onInput);
  root.addEventListener('click', onClick);
}

function categories() {
  return store.categories().filter((c) => c.id !== EXTRA_CATEGORY_ID);
}

function draw() {
  const cats = categories();
  root.innerHTML = `
    <h1>Log a past session</h1>
    <p class="muted">For a session you did without the timer. Enter what you did, then answer the reflection questions as normal. It counts towards your time like any other session.</p>
    <div class="card">
      <label>When</label>
      <input name="date" type="date" value="${esc(root.querySelector?.('[name=date]')?.value || dayKey())}" max="${dayKey()}" />
    </div>
    ${rows.map((r, i) => {
      const subs = store.data.settings.subcategories.filter((s) => s.categoryId === r.categoryId);
      return `
      <div class="card" data-row="${esc(r.key)}">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <h3 style="margin:0">Activity ${i + 1}</h3>
          ${rows.length > 1 ? `<button class="btn btn-ghost" data-rm="${esc(r.key)}" aria-label="Remove activity">✕</button>` : ''}
        </div>
        <label>Category</label>
        <select data-f="categoryId">
          <option value="">Choose…</option>
          ${cats.map((c) => `<option value="${esc(c.id)}" ${c.id === r.categoryId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
        </select>
        ${r.categoryId ? `
          <label>Sub-category <span class="muted">(optional)</span></label>
          <select data-f="subcategoryId">
            <option value="">None</option>
            ${subs.map((s) => `<option value="${esc(s.id)}" ${s.id === r.subcategoryId ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}
            <option value="__new" ${r.subcategoryId === '__new' ? 'selected' : ''}>+ New sub-category…</option>
          </select>
          ${r.subcategoryId === '__new' ? `<input data-f="newSub" value="${esc(r.newSub)}" placeholder="New sub-category name" style="margin-top:8px" />` : ''}` : ''}
        <label>What exactly did you do? <span class="muted">(optional)</span></label>
        <input data-f="description" maxlength="300" value="${esc(r.description)}" placeholder="e.g. Chapter 4 of the thermodynamics notes" />
        <label>Time spent</label>
        <input data-f="mins" class="time-input" value="${esc(r.mins)}" placeholder="1h 30m or 90" />
      </div>`;
    }).join('')}
    <button class="btn btn-ghost btn-block" data-act="add">+ Add another activity</button>
    <button class="btn btn-primary btn-block btn-big" data-act="next" style="margin-top:14px">Next: reflect</button>
  `;
}

function rowOf(el) {
  const key = el.closest('[data-row]')?.dataset.row;
  return rows.find((r) => r.key === key);
}

function onInput(e) {
  const r = rowOf(e.target);
  if (r && e.target.dataset.f) r[e.target.dataset.f] = e.target.value;
}

function onChange(e) {
  const r = rowOf(e.target);
  const f = e.target.dataset.f;
  if (!r || !f) return;
  r[f] = e.target.value;
  if (f === 'categoryId') { r.subcategoryId = ''; r.newSub = ''; draw(); }
  if (f === 'subcategoryId') draw();
}

function onClick(e) {
  const rm = e.target.closest('[data-rm]');
  if (rm) { rows = rows.filter((r) => r.key !== rm.dataset.rm); draw(); return; }
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (act === 'add') { rows.push(blankRow()); draw(); }
  if (act === 'next') next();
}

function next() {
  const date = root.querySelector('[name=date]').value || dayKey();
  if (date > dayKey()) { toast('That date is in the future'); return; }
  const items = [];
  for (const [i, r] of rows.entries()) {
    const label = rows.length > 1 ? `Activity ${i + 1}: ` : '';
    if (!r.categoryId) { toast(`${label}choose a category`); return; }
    if (r.subcategoryId === '__new' && !r.newSub.trim()) { toast(`${label}name the new sub-category`); return; }
    const minutes = parseMinutes(r.mins);
    if (!minutes) { toast(`${label}enter the time spent, like 1h 30m or 90`); return; }
    items.push({ ...r, minutes });
  }

  store.update((d) => {
    const blocks = items.map((r) => {
      const c = d.settings.categories.find((x) => x.id === r.categoryId);
      let subId = r.subcategoryId && r.subcategoryId !== '__new' ? r.subcategoryId : null;
      if (r.subcategoryId === '__new') {
        const name = r.newSub.trim();
        const existing = d.settings.subcategories.find((s) => s.categoryId === c.id && s.name.toLowerCase() === name.toLowerCase());
        subId = existing?.id || uid();
        if (!existing) d.settings.subcategories.push({ id: subId, categoryId: c.id, name });
      }
      const sub = subId && d.settings.subcategories.find((s) => s.id === subId);
      return { category: c, subcategory: sub || null, description: r.description.trim(), minutes: r.minutes };
    });
    const s = retroSession(date, blocks);
    d.sessions.push(s);
    d.activeSessionId = s.id;
  });
  go('reflect');
}
