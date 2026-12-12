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
  b.reflectMs = elapsedMs(s.runtime);
  b.reflection = reflection;
  b.status = 'done';
  b.endedAt = new Date().toISOString();
  next(s);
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

export function finishSession(s) {
  s.status = 'complete';
  s.endedAt = new Date().toISOString();
}
