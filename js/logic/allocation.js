// Splits the available time across categories by their ratios, and handles every edit to the plan.
// - Removing a category rebalances by the remaining ratios (Study 40 + Music 10 over 10h -> 8h / 2h).
// - Manual edits to any minute are kept as typed; the planned total is shown against the available time.
// - Subtasks draw from their category's budget, and the category grows if timed subtasks exceed it.
// All functions are pure: they take a draft and return a new one.

// Largest-remainder split of whole minutes, so the parts always add up to the total exactly.
export function splitByRatio(total, items) {
  const sum = items.reduce((s, i) => s + Math.max(0, Number(i.ratio) || 0), 0);
  const out = {};
  if (!items.length) return out;
  if (sum <= 0) {
    items.forEach((i) => { out[i.id] = 0; });
    return out;
  }
  const raw = items.map((i) => ({ id: i.id, exact: (total * Math.max(0, Number(i.ratio) || 0)) / sum }));
  raw.forEach((r) => { out[r.id] = Math.floor(r.exact); });
  let left = total - raw.reduce((s, r) => s + out[r.id], 0);
  [...raw]
    .sort((a, b) => (b.exact - Math.floor(b.exact)) - (a.exact - Math.floor(a.exact)))
    .forEach((r) => { if (left > 0) { out[r.id] += 1; left -= 1; } });
  return out;
}

export function timedSubtaskMinutes(item) {
  return item.subtasks.filter((s) => !s.openTime).reduce((t, s) => t + (s.minutes || 0), 0);
}

function grow(item) {
  return { ...item, minutes: Math.max(item.minutes, timedSubtaskMinutes(item)) };
}

const clone = (draft) => ({
  ...draft,
  items: draft.items.map((i) => ({ ...i, subtasks: i.subtasks.map((s) => ({ ...s })) })),
  removed: [...draft.removed],
});

// New plan from the available time, using every category in its saved order.
export function buildDraft(availableMinutes, categories) {
  const draft = {
    availableMinutes,
    items: categories.map((c) => ({ categoryId: c.id, minutes: 0, manual: false, subtasks: [] })),
    removed: [],
  };
  return rebalance(draft, categories);
}

// Re-split the available time by ratio across the categories still in the plan (clears manual edits).
export function rebalance(draft, categories) {
  const d = clone(draft);
  const ratioOf = (id) => categories.find((c) => c.id === id)?.ratio ?? 0;
  const split = splitByRatio(d.availableMinutes, d.items.map((i) => ({ id: i.categoryId, ratio: ratioOf(i.categoryId) })));
  d.items = d.items.map((i) => grow({ ...i, minutes: split[i.categoryId] ?? 0, manual: false }));
  return d;
}

export function setAvailable(draft, minutes, categories) {
  return rebalance({ ...clone(draft), availableMinutes: minutes }, categories);
}

export function removeCategory(draft, categoryId, categories) {
  const d = clone(draft);
  d.items = d.items.filter((i) => i.categoryId !== categoryId);
  if (!d.removed.includes(categoryId)) d.removed.push(categoryId);
  return rebalance(d, categories);
}

export function restoreCategory(draft, categoryId, categories) {
  const d = clone(draft);
  d.removed = d.removed.filter((id) => id !== categoryId);
  if (!d.items.some((i) => i.categoryId === categoryId)) {
    d.items.push({ categoryId, minutes: 0, manual: false, subtasks: [] });
  }
  return rebalance(d, categories);
}

// Manual edit. Can't go below the category's timed subtasks.
export function setMinutes(draft, categoryId, minutes) {
  const d = clone(draft);
  d.items = d.items.map((i) => (i.categoryId === categoryId
    ? grow({ ...i, minutes: Math.max(0, Math.round(minutes)), manual: true })
    : i));
  return d;
}

export function addSubtask(draft, categoryId, subtask) {
  const d = clone(draft);
  d.items = d.items.map((i) => (i.categoryId === categoryId ? grow({ ...i, subtasks: [...i.subtasks, subtask] }) : i));
  return d;
}

export function removeSubtask(draft, categoryId, subtaskId) {
  const d = clone(draft);
  d.items = d.items.map((i) => (i.categoryId === categoryId
    ? { ...i, subtasks: i.subtasks.filter((s) => s.id !== subtaskId) }
    : i));
  return d;
}

export function reorder(draft, orderedIds) {
  const d = clone(draft);
  d.items = orderedIds.map((id) => d.items.find((i) => i.categoryId === id)).filter(Boolean);
  return d;
}

export function plannedTotal(draft) {
  return draft.items.reduce((t, i) => t + i.minutes, 0);
}

// Time in a category not claimed by timed subtasks (open-time subtasks share this).
export function unassignedMinutes(item) {
  return Math.max(0, item.minutes - timedSubtaskMinutes(item));
}

// Drop categories deleted in Settings since the plan was made.
export function pruneDraft(draft, categories) {
  const ids = new Set(categories.map((c) => c.id));
  const d = clone(draft);
  d.items = d.items.filter((i) => ids.has(i.categoryId));
  d.removed = d.removed.filter((id) => ids.has(id));
  return d;
}
