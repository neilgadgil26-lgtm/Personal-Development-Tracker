// Keeps the device copy and the Google Doc in step.
// On open/refresh/focus: pull from the Doc. On every change: push the queue. Offline: keep queueing.
// Conflicts are resolved per record by updatedAt (last write wins), so phone and laptop can both be used.
export function startSync() { /* TODO */ }
export async function pull() { /* TODO */ }
export async function pushQueue() { /* TODO */ }
export function status() { /* TODO: 'synced' | 'pending' | 'offline' | 'signed-out' for the top bar */ }
