// Drift-free countdown/stopwatch based on timestamps (Date.now()), not setInterval counts,
// so it stays correct if the tab sleeps. Running timer state is saved so a reload resumes it.
// Modes: block countdown, reflection countdown, overspill stopwatch, break stopwatch, open-time stopwatch.
export function createTimer({ mode, durationMs, onTick, onDone }) { /* TODO */ }
