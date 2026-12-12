// Session planning: enter available time -> allocation by ratios -> red ✕ to remove, edit any minute,
// drag to reorder, add subtasks (saved sub-category + one-off description, timed or open time).
// The big play button at the top starts the session.
import { store } from '../core/store.js';
import { go } from '../core/router.js';
import { esc, formatMinutes, parseMinutes, toast, uid } from '../core/ui.js';
import * as A from '../logic/allocation.js';
import { sessionFromDraft } from '../logic/session.js';
import { unlockAudio } from '../timer/alarm.js';

const PLAY_ICON = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z"/></svg>';

let root = null;
let openFormFor = null; // category id whose "add subtask" form is open

export function render(el) {
  root = el;
  openFormFor = null;
  draw();
  root.addEventListener('click', onClick);
  root.addEventListener('change', onChange);
  root.addEventListener('pointerdown', onDragStart);
  root.addEventListener('submit', (e) => e.preventDefault());
}

function cats() { return store.categories(); }
function draft() {
  const d = store.data.draft;
  return d ? A.pruneDraft(d, cats()) : null;
}
function saveDraft(d) { store.update((data) => { data.draft = d; }); draw(); }

function draw() {
  const d = draft();
  root.innerHTML = d ? planHtml(d) : timeEntryHtml();
}

function timeEntryHtml() {
  return `
    <h1>How much time do you have?</h1>
    <p class="muted">It’s split across your categories by your ratios. You can change anything after.</p>
    <form class="card" data-form="time">
      <label for="avail">Available time</label>
      <input id="avail" name="avail" inputmode="text" autocomplete="off" placeholder="e.g. 10h, 2h30, 90" />
      <div class="row wrap" style="margin-top:10px">
        ${[60, 120, 240, 360, 600].map((m) => `<button type="button" class="btn" data-quick="${m}">${formatMinutes(m)}</button>`).join('')}
      </div>
      <button type="button" class="btn btn-primary btn-block btn-big" data-act="allocate" style="margin-top:14px">Allocate my time</button>
    </form>
  `;
}

function planHtml(d) {
  const total = A.plannedTotal(d);
  const diff = total - d.availableMinutes;
  return `
    <div class="play-wrap">
      <button class="play-btn" data-act="play" aria-label="Start session" ${d.items.length ? '' : 'disabled'}>${PLAY_ICON}</button>
      <div class="muted small">Press play to lock in</div>
    </div>
    <div class="card">
      <div class="row">
        <label for="avail" style="margin:0">Available</label>
        <span class="spacer"></span>
        <input id="avail" class="time-input" data-field="available" value="${formatMinutes(d.availableMinutes)}" />
      </div>
      <div class="plan-summary">
        <span>Planned <strong>${formatMinutes(total)}</strong></span>
        ${diff ? `<span class="over">${diff > 0 ? `${formatMinutes(diff)} over` : `${formatMinutes(-diff)} spare`}</span>` : '<span>Matches your time</span>'}
        <button class="btn-ghost small" style="min-height:0;padding:0" data-act="reset">Reset to ratios</button>
      </div>
    </div>
    <div id="cat-list" style="margin-top:12px">
      ${d.items.map((i) => itemHtml(i)).join('')}
    </div>
    ${d.items.length ? '' : '<div class="empty">Every category is removed. Add one back below.</div>'}
    ${d.removed.length ? `
      <div class="removed-list card">
        <h3>Removed</h3>
        <div class="row wrap">
          ${d.removed.map((id) => `<button class="btn" data-restore="${esc(id)}">+ ${esc(store.category(id)?.name)}</button>`).join('')}
        </div>
      </div>` : ''}
    <button class="btn btn-ghost btn-block" data-act="clear" style="margin-top:14px">Start over with a new time</button>
  `;
}

function itemHtml(item) {
  const c = store.category(item.categoryId);
  const timed = A.timedSubtaskMinutes(item);
  const open = item.subtasks.filter((s) => s.openTime).length;
  const left = A.unassignedMinutes(item);
  let note = '';
  if (item.subtasks.length && !open && left > 0) {
    note = `<span class="pill warn">${formatMinutes(left)} not in a subtask</span>`;
  } else if (open && left > 0) {
    note = `<span class="pill">${formatMinutes(left)} for open time</span>`;
  } else if (open) {
    note = '<span class="pill warn">no time left for open time</span>';
  }
  return `
    <div class="card cat-card" data-id="${esc(item.categoryId)}">
      <div class="cat-head">
        <span class="drag-handle" aria-label="Drag to reorder">⋮⋮</span>
        <span class="cat-name">${esc(c.name)}</span>
        <input class="time-input" data-field="minutes" data-id="${esc(item.categoryId)}" value="${formatMinutes(item.minutes)}" aria-label="Minutes for ${esc(c.name)}" />
        <button class="icon-btn x-btn" data-remove="${esc(item.categoryId)}" aria-label="Remove ${esc(c.name)}">✕</button>
      </div>
      <div class="cat-meta">Ratio ${c.ratio}${item.manual ? ' · edited' : ''}${timed ? ` · subtasks ${formatMinutes(timed)}` : ''} ${note}</div>
      <div class="subtasks">
        ${item.subtasks.map((s) => subtaskHtml(item.categoryId, s, item)).join('')}
        ${openFormFor === item.categoryId ? subFormHtml(item.categoryId) : `<button class="btn-ghost small" style="min-height:36px;padding:0" data-addsub="${esc(item.categoryId)}">+ Add subtask</button>`}
      </div>
    </div>
  `;
}

function subtaskHtml(categoryId, s) {
  const name = store.data.settings.subcategories.find((x) => x.id === s.subcategoryId)?.name || 'Subtask';
  return `
    <div class="subtask">
      <div class="grow">
        <div><strong>${esc(name)}</strong></div>
        ${s.description ? `<div class="desc">${esc(s.description)}</div>` : ''}
      </div>
      <span class="pill">${s.openTime ? 'Open time' : formatMinutes(s.minutes)}</span>
      <button class="icon-btn x-btn" data-rmsub="${esc(s.id)}" data-cat="${esc(categoryId)}" aria-label="Remove subtask">✕</button>
    </div>
  `;
}

function subFormHtml(categoryId) {
  const subs = store.data.settings.subcategories.filter((s) => s.categoryId === categoryId);
  return `
    <div class="sub-form" data-subform="${esc(categoryId)}">
      <label>Sub-category</label>
      ${subs.length ? `
        <select name="sub">
          ${subs.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}
          <option value="__new">+ New sub-category…</option>
        </select>
        <input name="newsub" placeholder="New sub-category name" style="margin-top:8px;display:none" />
      ` : `
        <input name="newsub" placeholder="e.g. Solid mechanics (saved for next time)" />
      `}
      <label>What exactly will you do?</label>
      <input name="desc" placeholder="One-off description" />
      <label>Time</label>
      <div class="row">
        <input name="mins" class="time-input" placeholder="30m" />
        <label class="check" style="margin:0"><input type="checkbox" name="open" /> Open time</label>
      </div>
      <div class="row" style="margin-top:12px">
        <button class="btn btn-primary" data-savesub="${esc(categoryId)}">Add</button>
        <button class="btn btn-ghost" data-act="cancelsub">Cancel</button>
      </div>
    </div>
  `;
}

function onClick(e) {
  const t = e.target.closest('button');
  if (!t) return;
  const d = draft();
  const quick = t.dataset.quick;
  if (quick) { root.querySelector('#avail').value = formatMinutes(+quick); return; }

  switch (t.dataset.act) {
    case 'allocate': {
      const m = parseMinutes(root.querySelector('#avail').value);
      if (!m || m <= 0) { toast('Enter a time like 2h30 or 90'); return; }
      saveDraft(A.buildDraft(m, cats()));
      return;
    }
    case 'reset': saveDraft(A.rebalance(d, cats())); return;
    case 'clear': if (confirm('Clear this plan?')) saveDraft(null); return;
    case 'cancelsub': openFormFor = null; draw(); return;
    case 'play': startSession(d); return;
    default: break;
  }
  if (t.dataset.remove) { saveDraft(A.removeCategory(d, t.dataset.remove, cats())); return; }
  if (t.dataset.restore) { saveDraft(A.restoreCategory(d, t.dataset.restore, cats())); return; }
  if (t.dataset.addsub) { openFormFor = t.dataset.addsub; draw(); return; }
  if (t.dataset.rmsub) { saveDraft(A.removeSubtask(d, t.dataset.cat, t.dataset.rmsub)); return; }
  if (t.dataset.savesub) saveSubtask(d, t.dataset.savesub);
}

function onChange(e) {
  const el = e.target;
  const d = draft();
  if (el.name === 'sub') {
    const box = el.closest('.sub-form').querySelector('[name=newsub]');
    box.style.display = el.value === '__new' ? '' : 'none';
    return;
  }
  if (el.name === 'open') {
    el.closest('.sub-form').querySelector('[name=mins]').disabled = el.checked;
    return;
  }
  if (!d) return;
  if (el.dataset.field === 'available') {
    const m = parseMinutes(el.value);
    if (!m) { toast('Enter a time like 2h30 or 90'); draw(); return; }
    saveDraft(A.setAvailable(d, m, cats()));
  }
  if (el.dataset.field === 'minutes') {
    const m = parseMinutes(el.value);
    if (m === null) { toast('Enter a time like 1h15 or 45'); draw(); return; }
    const next = A.setMinutes(d, el.dataset.id, m);
    const item = next.items.find((i) => i.categoryId === el.dataset.id);
    if (item.minutes > m) toast(`Kept at ${formatMinutes(item.minutes)} to fit its subtasks`);
    saveDraft(next);
  }
}

function saveSubtask(d, categoryId) {
  const form = root.querySelector(`[data-subform="${CSS.escape(categoryId)}"]`);
  const sel = form.querySelector('[name=sub]');
  const newName = form.querySelector('[name=newsub]').value.trim();
  const desc = form.querySelector('[name=desc]').value.trim();
  const openTime = form.querySelector('[name=open]').checked;
  const minutes = openTime ? null : parseMinutes(form.querySelector('[name=mins]').value);

  let subcategoryId = sel && sel.value !== '__new' ? sel.value : null;
  if (!subcategoryId) {
    if (!newName) { toast('Pick or name a sub-category'); return; }
    const existing = store.data.settings.subcategories.find(
      (s) => s.categoryId === categoryId && s.name.toLowerCase() === newName.toLowerCase(),
    );
    subcategoryId = existing?.id || uid();
    if (!existing) {
      store.update((data) => { data.settings.subcategories.push({ id: subcategoryId, categoryId, name: newName }); });
    }
  }
  if (!openTime && (!minutes || minutes <= 0)) { toast('Give it a time, or tick Open time'); return; }

  const before = d.items.find((i) => i.categoryId === categoryId).minutes;
  const next = A.addSubtask(d, categoryId, { id: uid(), subcategoryId, description: desc, minutes, openTime });
  const after = next.items.find((i) => i.categoryId === categoryId).minutes;
  if (after > before) toast(`${store.category(categoryId).name} grew to ${formatMinutes(after)} to fit`);
  openFormFor = null;
  saveDraft(next);
}

function startSession(d) {
  if (!d?.items.length) return;
  unlockAudio(); // the play tap is what allows sound later on iPhone
  const session = sessionFromDraft(d, store.data.settings);
  if (!session.blocks.length) { toast('Nothing to time yet'); return; }
  store.update((data) => {
    data.sessions.push(session);
    data.activeSessionId = session.id;
    data.draft = null;
  });
  go('run', { start: 1 });
}

// Drag to reorder, by the ⋮⋮ handle. Works with touch and mouse (pointer events).
function onDragStart(e) {
  const handle = e.target.closest('.drag-handle');
  if (!handle) return;
  e.preventDefault();
  const card = handle.closest('.cat-card');
  const list = card.parentElement;
  let startY = e.clientY;
  card.classList.add('dragging');
  handle.setPointerCapture(e.pointerId);

  const move = (ev) => {
    const prev = card.previousElementSibling;
    const next = card.nextElementSibling;
    if (next && ev.clientY > next.getBoundingClientRect().top + next.offsetHeight / 2) {
      list.insertBefore(next, card);
      startY += next.offsetHeight + 12;
    } else if (prev && ev.clientY < prev.getBoundingClientRect().top + prev.offsetHeight / 2) {
      list.insertBefore(card, prev);
      startY -= prev.offsetHeight + 12;
    }
    card.style.transform = `translateY(${ev.clientY - startY}px)`;
  };
  const up = () => {
    handle.removeEventListener('pointermove', move);
    handle.removeEventListener('pointerup', up);
    handle.removeEventListener('pointercancel', up);
    card.style.transform = '';
    card.classList.remove('dragging');
    const order = [...list.querySelectorAll('.cat-card')].map((c) => c.dataset.id);
    saveDraft(A.reorder(draft(), order));
  };
  handle.addEventListener('pointermove', move);
  handle.addEventListener('pointerup', up);
  handle.addEventListener('pointercancel', up);
}
