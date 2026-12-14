// History insights, computed from logged blocks. Plain numbers, no fluff.
// Time for a block = work + overspill + reflection (breaks are counted separately).
import { RATING_LEVELS } from '../core/defaults.js';
import { dayKey } from '../core/ui.js';

export function blockMinutes(b) {
  // carryMs: time spent on a block before it was skipped and brought back.
  return ((b.workMs || 0) + (b.overspillMs || 0) + (b.reflectMs || 0) + (b.carryMs || 0)) / 60000;
}

export function minutesOnDay(sessions, day) {
  return sessions
    .filter((s) => s.date === day)
    .reduce((sum, s) => sum + s.blocks.reduce((t, b) => t + blockMinutes(b), 0), 0);
}

// range: number of days back including today, or null for all time
export function sessionsInRange(sessions, days) {
  if (!days) return sessions;
  const start = new Date();
  start.setDate(start.getDate() - (days - 1));
  const from = dayKey(start);
  return sessions.filter((s) => s.date >= from);
}

const allBlocks = (sessions) => sessions.flatMap((s) => s.blocks.map((b) => ({ ...b, date: s.date })));

export function totals(sessions) {
  const blocks = allBlocks(sessions);
  const minutes = blocks.reduce((t, b) => t + blockMinutes(b), 0);
  const days = new Set(sessions.filter((s) => s.blocks.some((b) => blockMinutes(b) > 0)).map((s) => s.date));
  return {
    minutes,
    activeDays: days.size,
    perActiveDay: days.size ? minutes / days.size : 0,
    sessions: sessions.filter((s) => s.blocks.length).length,
    breakMinutes: sessions.reduce((t, s) => t + s.breaks.reduce((x, b) => x + b.ms, 0), 0) / 60000,
    overspillMinutes: blocks.reduce((t, b) => t + (b.overspillMs || 0), 0) / 60000,
    skipped: blocks.filter((b) => b.status === 'skipped').length,
    overspilled: blocks.filter((b) => b.overspillMs > 0).length,
  };
}

// Actual share of time per category against its target share from the current ratios.
export function timeSplitVsTarget(sessions, categories) {
  const byCat = {};
  allBlocks(sessions).forEach((b) => {
    byCat[b.categoryId] = byCat[b.categoryId] || { name: b.categoryName, minutes: 0 };
    byCat[b.categoryId].minutes += blockMinutes(b);
  });
  const total = Object.values(byCat).reduce((t, c) => t + c.minutes, 0);
  const ratioTotal = categories.reduce((t, c) => t + (Number(c.ratio) || 0), 0) || 1;
  const rows = categories.map((c) => ({
    id: c.id,
    name: c.name,
    minutes: byCat[c.id]?.minutes || 0,
    actualPct: total ? ((byCat[c.id]?.minutes || 0) / total) * 100 : 0,
    targetPct: ((Number(c.ratio) || 0) / ratioTotal) * 100,
  }));
  // Time in categories that have since been deleted
  Object.entries(byCat).forEach(([id, c]) => {
    if (!categories.some((x) => x.id === id) && c.minutes > 0) {
      rows.push({ id, name: `${c.name} (deleted)`, minutes: c.minutes, actualPct: (c.minutes / total) * 100, targetPct: 0 });
    }
  });
  return { total, rows };
}

// Biggest shortfall of actual share vs target share.
export function mostNeglected(split) {
  const candidates = split.rows.filter((r) => r.targetPct > 0);
  if (!candidates.length || !split.total) return null;
  return candidates.reduce((worst, r) => (r.targetPct - r.actualPct > worst.targetPct - worst.actualPct ? r : worst));
}

// Share of each rating level per metric, optionally for one category.
export function ratingSummary(sessions, metrics, categoryId = null) {
  const out = {};
  metrics.forEach((m) => { out[m] = { count: 0, levels: RATING_LEVELS.map(() => 0) }; });
  allBlocks(sessions)
    .filter((b) => b.reflection && (!categoryId || b.categoryId === categoryId))
    .forEach((b) => {
      Object.entries(b.reflection.ratings || {}).forEach(([m, lvl]) => {
        const i = RATING_LEVELS.indexOf(lvl);
        if (!out[m] || i < 0) return;
        out[m].count += 1;
        out[m].levels[i] += 1;
      });
    });
  return out;
}

// Minutes per day for the last `days` days (oldest first).
export function minutesPerDay(sessions, days) {
  const out = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = dayKey(d);
    out.push({ day: key, minutes: minutesOnDay(sessions, key) });
  }
  return out;
}

// Sub-category time: % of its category and % of all time.
export function subcategoryShare(sessions) {
  const blocks = allBlocks(sessions);
  const total = blocks.reduce((t, b) => t + blockMinutes(b), 0);
  const catTotals = {};
  const subs = {};
  blocks.forEach((b) => {
    const m = blockMinutes(b);
    catTotals[b.categoryId] = (catTotals[b.categoryId] || 0) + m;
    if (b.kind !== 'subtask') return;
    const key = `${b.categoryId}|${b.subcategoryId}`;
    subs[key] = subs[key] || { categoryId: b.categoryId, categoryName: b.categoryName, name: b.subcategoryName, minutes: 0 };
    subs[key].minutes += m;
  });
  return Object.values(subs)
    .map((s) => ({
      ...s,
      pctOfCategory: catTotals[s.categoryId] ? (s.minutes / catTotals[s.categoryId]) * 100 : 0,
      pctOfTotal: total ? (s.minutes / total) * 100 : 0,
    }))
    .sort((a, b) => a.categoryName.localeCompare(b.categoryName) || b.minutes - a.minutes);
}
