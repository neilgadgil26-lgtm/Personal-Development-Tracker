// Merges this device's data with the copy in Google, so the phone and laptop can both be used.
// Rules:
// - Sessions: union by id. If both have the same session, keep the one with more blocks finished
//   (this device's copy always wins for the session it is running right now).
// - Settings: whichever side changed them most recently. Untouched defaults never win.
// - Recall questions, photos and journal marks: union by id; for the same question, the copy with more
//   reviews, and a question deleted on either device stays deleted.
// - draft and activeSessionId belong to this device only.

const finished = (s) => (s.blocks || []).filter((b) => b.status === 'done' || b.status === 'skipped').length;

function pickSession(local, remote, activeId) {
  if (local.id === activeId) return local;
  const a = finished(local);
  const b = finished(remote);
  if (a !== b) return a > b ? local : remote;
  // Same progress: the copy changed last wins (finishing it, or correcting its time afterwards).
  const stamp = (x) => [x.endedAt || '', x.editedAt || ''].sort().pop();
  if (stamp(remote) > stamp(local)) return remote;
  return local;
}

function unionBy(a = [], b = [], key, choose) {
  const map = new Map();
  a.forEach((x) => map.set(key(x), x));
  b.forEach((x) => {
    const k = key(x);
    map.set(k, map.has(k) ? choose(map.get(k), x) : x);
  });
  return [...map.values()];
}

export function mergeData(local, remote) {
  if (!remote) return local;
  const sessions = unionBy(local.sessions, remote.sessions, (s) => s.id,
    (l, r) => pickSession(l, r, local.activeSessionId))
    .sort((x, y) => (x.createdAt || '').localeCompare(y.createdAt || ''));

  const lt = local.settingsUpdatedAt || '';
  const rt = remote.settingsUpdatedAt || '';
  const useRemoteSettings = rt > lt;
  // The recall repo link is set once and must survive a settings edit made on a device that
  // hadn't received it yet: keep whichever copy has a token (the newer one if both do).
  const winner = useRemoteSettings ? remote.settings : local.settings;
  const other = useRemoteSettings ? local.settings : remote.settings;
  const settings = winner?.recallBridge?.token || !other?.recallBridge?.token
    ? winner
    : { ...winner, recallBridge: other.recallBridge };

  return {
    ...local,
    version: Math.max(local.version || 1, remote.version || 1),
    settings,
    settingsUpdatedAt: useRemoteSettings ? remote.settingsUpdatedAt : local.settingsUpdatedAt,
    sessions,
    recall: unionBy(local.recall, remote.recall, (q) => q.id, (l, r) => {
      const pick = (r.reviews || []).length > (l.reviews || []).length ? r : l;
      const deleted = l.deleted || r.deleted; // a deletion on either device sticks
      return deleted && !pick.deleted ? { ...pick, deleted } : pick;
    }),
    photos: unionBy(local.photos, remote.photos, (p) => p.id, (l, r) => (l.driveId ? l : r)),
    journaled: [...new Set([...(local.journaled || []), ...(remote.journaled || [])])],
    bridged: [...new Set([...(local.bridged || []), ...(remote.bridged || [])])],
    updatedAt: (remote.updatedAt || '') > (local.updatedAt || '') ? remote.updatedAt : local.updatedAt,
    draft: local.draft,
    activeSessionId: local.activeSessionId,
  };
}

// What is stored in Google: everything except this device's own draft and running-session pointer.
export function forRemote(data) {
  const { draft, activeSessionId, ...rest } = data;
  return rest;
}
