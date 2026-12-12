// Keeps the device copy and the Google Doc in step.
// On open/refresh/focus: pull from the Doc. On every change: push the queue. Offline: keep queueing.
// Conflicts are resolved per record by updatedAt (last write wins), so phone and laptop can both be used.
// Built in step 7: until then data lives on this device only.
export function startSync() { /* step 7 */ }
export async function pull() { /* step 7 */ }
export async function pushQueue() { /* step 7 */ }
export function status() { return 'Saved on this device'; }
