// History insights, computed from logged blocks. Plain numbers, no fluff.
// (Full insights are built in step 6.)

// Total minutes logged for a block: work + overspill + reflection.
export function blockMinutes(b) {
  return ((b.workMs || 0) + (b.overspillMs || 0) + (b.reflectMs || 0)) / 60000;
}

export function minutesOnDay(sessions, day) {
  return sessions
    .filter((s) => s.date === day)
    .reduce((sum, s) => sum + s.blocks.reduce((t, b) => t + blockMinutes(b), 0), 0);
}
