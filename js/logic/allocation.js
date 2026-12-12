// Splits the available time across categories by their ratios.
// Removing a category rebalances by the remaining ratios (e.g. Study 40 + Music 10 over 10h -> 8h / 2h).
// Manual edits to any minute are respected; subtasks draw from the category's budget and the
// category grows if its subtasks exceed it.
export function allocate(totalMinutes, categories) { /* TODO: largest-remainder rounding to whole minutes */ }
export function removeAndRebalance(plan, categoryId) { /* TODO */ }
export function setManual(plan, categoryId, minutes) { /* TODO */ }
export function addSubtask(plan, categoryId, subtask) { /* TODO: grow category if over budget */ }
export function reorder(plan, fromIndex, toIndex) { /* TODO: drag to reorder */ }
