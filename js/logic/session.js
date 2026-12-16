// Turns a finished plan into the ordered list of timed blocks that the run screen works through.
import { uid, dayKey } from '../core/ui.js';
import { unassignedMinutes } from './allocation.js';
import { reflectionMinutes } from './reflection.js';
import { elapsedMs } from '../timer/timer.js';

export function sessionFromDraft(draft, settings) {
  const cat = (id) => settings.categories.find((c) => c.id === id);
  const sub = (id) => settings.subcategories.find((s) => s.id === id);
  const blocks = [];

  draft.items.forEach((item) => {
    const c = cat(item.categoryId);
    if (!c) return;
    const base = { categoryId: c.id, categoryName: c.name, status: 'pending', workMs: 0, overspillMs: 0, reflectMs: 0 };

    if (!item.subtasks.length) {
      if (item.minutes > 0) blocks.push({ ...base, id: uid(), kind: 'category', plannedMinutes: item.minutes, openTime: false });
      return;
    }

    // With subtasks there is no overall category timer: each subtask is its own block.
    const open = item.subtasks.filter((s) => s.openTime);
    const openTarget = open.length ? Math.floor(unassignedMinutes(item) / open.length) : 0;
    item.subtasks.forEach((s) => {
      blocks.push({
        ...base,
        id: uid(),
        kind: 'subtask',
        subcategoryId: s.subcategoryId,
        subcategoryName: sub(s.subcategoryId)?.name || '',
        description: s.description,
        openTime: s.openTime,
        plannedMinutes: s.openTime ? null : s.minutes,
        targetMinutes: s.openTime ? openTarget : null,  // soft guide for open time
      });
    });
    // Open-time subtasks have no end, so they get one reflection at category level afterwards.
    if (open.length) {
      blocks.push({ ...base, id: uid(), kind: 'category-reflection', plannedMinutes: null, openTime: false });
    }
  });

  return {
    id: uid(),
    date: dayKey(),
    createdAt: new Date().toISOString(),
    endedAt: null,
    status: 'active',
    availableMinutes: draft.availableMinutes,
    plan: draft,
    blocks,
    breaks: [],
    runtime: { index: 0, phase: 'ready', accMs: 0, runningSince: null, onBreak: null },
  };
}

// A session logged after the fact: each activity is a block whose time is already known, so it
// goes straight to its reflection. Reflection time isn't added on top, so the time you entered is
// exactly the time logged. items: [{ category, subcategory, description, minutes }]
export function retroSession(date, items) {
  const now = new Date().toISOString();
  return {
    id: uid(),
    retro: true,
    date,
    createdAt: now,
    endedAt: null,
    status: 'active',
    availableMinutes: null,
    blocks: items.map((it, i) => ({
      id: uid(),
      kind: it.subcategory ? 'subtask' : 'category',
      categoryId: it.category.id,
      categoryName: it.category.name,
      ...(it.subcategory ? { subcategoryId: it.subcategory.id, subcategoryName: it.subcategory.name } : {}),
      ...(it.description ? { description: it.description } : {}),
      openTime: false,
      plannedMinutes: it.minutes,
      reflectMinutes: 0,
      status: i === 0 ? 'active' : 'pending',
      workMs: it.minutes * 60000,
      overspillMs: 0,
      reflectMs: 0,
    })),
    breaks: [],
    runtime: { index: 0, phase: 'reflect', accMs: 0, runningSince: Date.now(), onBreak: null },
  };
}

// ---------------------------------------------------------------------------
// Running a session. These change the session object in place and are called inside store.update().
// Phases of the current block: ready -> work -> alarm -> (overspill) -> reflect -> next block.
// Open-time subtasks: ready -> work (stopwatch) -> next. Category reflections: ready -> reflect.

export function currentBlock(s) {
  return s.blocks[s.runtime.index] || null;
}

// Work time before the alarm for a timed block (planned minus its reflection).
export function workTargetMs(block) {
  if (block.openTime || block.plannedMinutes == null) return null;
  return (block.plannedMinutes - (block.reflectMinutes || 0)) * 60000;
}

function setPhase(s, phase, running = true) {
  s.runtime = { ...s.runtime, phase, accMs: 0, runningSince: running ? Date.now() : null, onBreak: null };
}

function next(s) {
  s.runtime = { index: s.runtime.index + 1, phase: 'ready', accMs: 0, runningSince: null, onBreak: null };
  if (s.runtime.index >= s.blocks.length) s.runtime.phase = 'done';
}

export function startBlock(s, rules) {
  const b = currentBlock(s);
  b.status = 'active';
  b.startedAt = b.startedAt || new Date().toISOString();
  if (b.kind === 'category-reflection') {
    const openMs = s.blocks
      .filter((x) => x.categoryId === b.categoryId && x.kind === 'subtask' && x.openTime)
      .reduce((t, x) => t + (x.workMs || 0), 0);
    b.reflectMinutes = reflectionMinutes(Math.round(openMs / 60000), rules, { cap: false });
    setPhase(s, 'reflect');
    return;
  }
  if (!b.openTime) b.reflectMinutes = reflectionMinutes(b.plannedMinutes, rules);
  setPhase(s, 'work');
}

// Called by the ticker: a timed block whose work time is used up starts ringing.
export function checkWorkDone(s) {
  const b = currentBlock(s);
  if (!b || s.runtime.phase !== 'work' || s.runtime.onBreak) return false;
  const target = workTargetMs(b);
  if (target == null || elapsedMs(s.runtime) < target) return false;
  b.workMs = target;
  s.runtime = { ...s.runtime, phase: 'alarm', accMs: 0, runningSince: null, alarmSince: Date.now() };
  return true;
}

export function startBreak(s) {
  const rt = s.runtime;
  if (rt.onBreak || !rt.runningSince) return;
  s.runtime = { ...rt, accMs: elapsedMs(rt), runningSince: null, onBreak: { startedAt: Date.now() } };
}

export function endBreak(s) {
  const rt = s.runtime;
  if (!rt.onBreak) return;
  const now = Date.now();
  s.breaks.push({
    blockId: currentBlock(s)?.id || null,
    startedAt: new Date(rt.onBreak.startedAt).toISOString(),
    endedAt: new Date(now).toISOString(),
    ms: now - rt.onBreak.startedAt,
  });
  s.runtime = { ...rt, onBreak: null, runningSince: now };
}

export function startOverspill(s) {
  setPhase(s, 'overspill');
}

export function goToReflect(s) {
  const b = currentBlock(s);
  if (s.runtime.phase === 'overspill') {
    if (s.runtime.onBreak) endBreak(s);
    b.overspillMs = elapsedMs(s.runtime);
    b.overspilled = b.overspillMs > 0;
  }
  setPhase(s, 'reflect');
}

// Open-time subtask: stop the stopwatch and move on (its reflection comes at category level).
export function finishOpen(s) {
  const b = currentBlock(s);
  if (s.runtime.onBreak) endBreak(s);
  b.workMs = elapsedMs(s.runtime);
  b.status = 'done';
  b.endedAt = new Date().toISOString();
  next(s);
}

export function completeReflection(s, reflection) {
  const b = currentBlock(s);
  b.reflectMs = s.retro ? 0 : elapsedMs(s.runtime);
  b.reflection = reflection;
  b.status = 'done';
  b.endedAt = new Date().toISOString();
  next(s);
  // A logged-after session has nothing to time, so the next activity goes straight to its reflection.
  if (s.retro && s.runtime.phase !== 'done') {
    currentBlock(s).status = 'active';
    setPhase(s, 'reflect');
  }
}

// Skip the current block, logging whatever time was spent on it.
export function skipBlock(s, reason = 'skipped') {
  const b = currentBlock(s);
  if (!b) return;
  if (s.runtime.onBreak) endBreak(s);
  const spent = elapsedMs(s.runtime);
  if (s.runtime.phase === 'work') b.workMs = spent;
  if (s.runtime.phase === 'overspill') b.overspillMs = spent;
  if (s.runtime.phase === 'reflect') b.reflectMs = spent;
  b.status = 'skipped';
  b.skipReason = reason;
  b.endedAt = new Date().toISOString();
  next(s);
}

export function endSession(s) {
  while (s.runtime.phase !== 'done') skipBlock(s, 'ended early');
  s.status = 'ended';
  s.endedAt = new Date().toISOString();
}

// ---------------------------------------------------------------------------
// Changing a session while it runs: reorder what's still to come, change its time, and bring back
// something that was skipped. Blocks before runtime.index are finished (done or skipped); the
// current block can only be moved while it hasn't been started.

export function editableFrom(s) {
  const { index, phase } = s.runtime;
  return phase === 'ready' || phase === 'done' ? index : index + 1;
}

// Keep each category's open-time reflection after the last of that category's open-time subtasks.
function placeReflections(s) {
  const from = editableFrom(s);
  s.blocks.slice(from).filter((b) => b.kind === 'category-reflection').forEach((cr) => {
    const i = s.blocks.indexOf(cr);
    let last = -1;
    s.blocks.forEach((b, j) => {
      if (j >= from && b.kind === 'subtask' && b.openTime && b.categoryId === cr.categoryId) last = j;
    });
    if (last > i) {
      s.blocks.splice(i, 1);
      s.blocks.splice(last, 0, cr); // last shifted down by one after removing cr
    }
  });
}

// dir: -1 earlier, +1 later. Only among blocks still to come.
export function moveBlock(s, blockId, dir) {
  const from = editableFrom(s);
  const i = s.blocks.findIndex((b) => b.id === blockId);
  const j = i + dir;
  if (i < from || j < from || j >= s.blocks.length) return false;
  [s.blocks[i], s.blocks[j]] = [s.blocks[j], s.blocks[i]];
  placeReflections(s);
  return true;
}

// New time for a block still to come, or the current one while its timer runs. For open-time
// subtasks it changes the soft target instead.
export function setBlockMinutes(s, blockId, minutes, rules) {
  const i = s.blocks.findIndex((b) => b.id === blockId);
  const b = s.blocks[i];
  if (!b || !(minutes > 0) || b.kind === 'category-reflection') return false;
  const running = i === s.runtime.index && s.runtime.phase === 'work';
  if (i < editableFrom(s) && !running) return false;
  if (b.openTime) { b.targetMinutes = minutes; return true; }
  b.plannedMinutes = minutes;
  if (running) b.reflectMinutes = reflectionMinutes(minutes, rules);
  return true;
}

// Bring a skipped block back as the next thing to do. Time already spent on it is kept (carryMs)
// and its planned time becomes what was left of it, at least 5 minutes.
export function reviveBlock(s, blockId) {
  const i = s.blocks.findIndex((b) => b.id === blockId);
  const b = s.blocks[i];
  if (!b || b.status !== 'skipped' || i >= s.runtime.index) return false;
  const wasDone = s.runtime.phase === 'done';
  const spent = (b.workMs || 0) + (b.overspillMs || 0) + (b.reflectMs || 0);
  s.blocks.splice(i, 1);
  s.runtime = { ...s.runtime, index: s.runtime.index - 1 };
  Object.assign(b, {
    status: 'pending', carryMs: (b.carryMs || 0) + spent, workMs: 0, overspillMs: 0, reflectMs: 0, overspilled: false,
  });
  delete b.skipReason; delete b.endedAt; delete b.startedAt; delete b.reflectMinutes;
  if (!b.openTime && b.plannedMinutes != null) {
    b.plannedMinutes = Math.max(5, Math.round(b.plannedMinutes - spent / 60000));
  }
  if (wasDone) s.runtime = { index: s.runtime.index, phase: 'ready', accMs: 0, runningSince: null, onBreak: null };
  s.blocks.splice(editableFrom(s), 0, b);
  // An open-time subtask needs a reflection to come after it.
  if (b.kind === 'subtask' && b.openTime
    && !s.blocks.slice(editableFrom(s)).some((x) => x.kind === 'category-reflection' && x.categoryId === b.categoryId)) {
    s.blocks.push({
      id: uid(), kind: 'category-reflection', categoryId: b.categoryId, categoryName: b.categoryName,
      plannedMinutes: null, openTime: false, status: 'pending', workMs: 0, overspillMs: 0, reflectMs: 0,
    });
  }
  placeReflections(s);
  return true;
}

// For a logged-after session that is stopped early: keep the activities already reflected on and
// drop the rest. If none were, it is kept as an empty "cancelled" session rather than deleted, so
// a copy already synced to Google can't bring it back (sessions merge by id, newer end wins).
export function dropUnreflected(d, sessionId) {
  const s = d.sessions.find((x) => x.id === sessionId);
  if (s) {
    s.blocks = s.blocks.filter((b) => b.status === 'done');
    s.runtime = { index: s.blocks.length, phase: 'done', accMs: 0, runningSince: null, onBreak: null };
    finishSession(s);
    if (!s.blocks.length) s.status = 'cancelled';
  }
  if (d.activeSessionId === sessionId) d.activeSessionId = null;
}

export function finishSession(s) {
  s.status = 'complete';
  s.endedAt = new Date().toISOString();
}

// ---------------------------------------------------------------------------
// Correcting a logged block's time afterwards (e.g. a timer left running while away).
// The time is taken off overspill first, then work, then earlier (brought-back) time, then
// reflection, so every total and the overspill figures stay consistent. The first original time
// is kept in originalMs, and the session gets editedAt so the change wins when devices sync.
export function blockTotalMs(b) {
  return (b.workMs || 0) + (b.overspillMs || 0) + (b.reflectMs || 0) + (b.carryMs || 0);
}

export function setBlockTotal(session, blockId, minutes) {
  const b = session.blocks.find((x) => x.id === blockId);
  if (!b || !(minutes >= 0)) return false;
  const before = blockTotalMs(b);
  const target = Math.round(minutes * 60000);
  if (target === before) return false;
  if (b.originalMs == null) b.originalMs = before;
  if (target > before) {
    b.workMs = (b.workMs || 0) + (target - before); // adding time back goes on the work time
  } else {
    let cut = before - target;
    for (const f of ['overspillMs', 'workMs', 'carryMs', 'reflectMs']) {
      const take = Math.min(cut, b[f] || 0);
      if (take) b[f] -= take;
      cut -= take;
    }
  }
  b.overspilled = (b.overspillMs || 0) > 0;
  session.editedAt = new Date().toISOString();
  return true;
}
