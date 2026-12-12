// Reflection rules: how long, and which questions.
// Length: 5 min for blocks of 30m+, 3 min for 20-30m, 2 min under 20m (taken out of the end of the block).
// Open-time subtasks have no end, so the reflection happens once at category level.
export function reflectionMinutes(blockMinutes, rules) { /* TODO */ }
export function questionsFor(category, { overspilled }) {
  // TODO: CORE_QUESTION, + OVERSPILL_QUESTION if overspilled, + KNOWLEDGE_QUESTION (with photo upload)
  // unless the category turns it off (Music), + the category's own questions, + rating metrics.
}
