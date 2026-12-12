// Turns a finished plan into the ordered list of timed blocks that the run screen works through.
import { uid, dayKey } from '../core/ui.js';
import { unassignedMinutes } from './allocation.js';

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
    runtime: { index: 0, phase: 'ready' },
  };
}
