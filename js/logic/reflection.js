// Reflection rules: how long, and which questions.
// Length: 5 min for blocks of 30m+, 3 min for 20-30m, 2 min under 20m (editable in Settings).
// It is taken out of the end of the block. Open-time subtasks reflect once at category level.
import { CORE_QUESTION, OVERSPILL_QUESTION, KNOWLEDGE_QUESTION } from '../core/defaults.js';

// `cap` stops a reflection taking more than half of a very short timed block. Category-level
// reflections (after open-time subtasks) come on top of the work, so they aren't capped.
export function reflectionMinutes(blockMinutes, rules, { cap = true } = {}) {
  const sorted = [...rules].sort((a, b) => b.minBlockMinutes - a.minBlockMinutes);
  const rule = sorted.find((r) => blockMinutes >= r.minBlockMinutes) || sorted[sorted.length - 1];
  const mins = rule ? rule.reflectMinutes : 0;
  return cap ? Math.min(mins, Math.floor(blockMinutes / 2)) : mins;
}

// The questions for one reflection, in order. `photo: true` marks the one that takes note photos.
export function questionsFor(category, { overspilled }) {
  const qs = [{ key: 'core', text: CORE_QUESTION }];
  if (overspilled) qs.push({ key: 'overspill', text: OVERSPILL_QUESTION });
  if (category?.knowledgeQuestion) qs.push({ key: 'knowledge', text: KNOWLEDGE_QUESTION, photo: true });
  (category?.questions || []).forEach((text, i) => qs.push({ key: `custom${i}`, text }));
  return qs;
}
