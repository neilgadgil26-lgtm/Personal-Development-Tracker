// Run with: node tests/merge.test.mjs
import assert from 'node:assert/strict';
import { mergeData, forRemote } from '../js/logic/merge.js';

const s = (id, done, extra = {}) => ({ id, createdAt: id, blocks: Array.from({ length: 3 }, (_, i) => ({ status: i < done ? 'done' : 'pending' })), ...extra });
const base = { settings: { a: 1 }, settingsUpdatedAt: null, sessions: [], recall: [], photos: [], journaled: [] };

// Union of sessions from both devices
let m = mergeData({ ...base, sessions: [s('1', 3)] }, { ...base, sessions: [s('2', 3)] });
assert.deepEqual(m.sessions.map((x) => x.id), ['1', '2']);

// Same session: more finished blocks wins, unless it's the one running here
m = mergeData({ ...base, sessions: [s('1', 1)] }, { ...base, sessions: [s('1', 3)] });
assert.equal(finishedCount(m.sessions[0]), 3);
m = mergeData({ ...base, activeSessionId: '1', sessions: [s('1', 1)] }, { ...base, sessions: [s('1', 3)] });
assert.equal(finishedCount(m.sessions[0]), 1);

// Fresh device defaults never overwrite synced settings
m = mergeData({ ...base, settings: { a: 'default' } }, { ...base, settings: { a: 'mine' }, settingsUpdatedAt: '2026-12-01' });
assert.equal(m.settings.a, 'mine');
// Newer local edit wins
m = mergeData({ ...base, settings: { a: 'new' }, settingsUpdatedAt: '2026-12-12' }, { ...base, settings: { a: 'old' }, settingsUpdatedAt: '2026-12-01' });
assert.equal(m.settings.a, 'new');

// Device-only fields stay local and aren't uploaded
m = mergeData({ ...base, draft: { x: 1 }, activeSessionId: '9' }, { ...base, draft: null, activeSessionId: null });
assert.deepEqual(m.draft, { x: 1 });
assert.equal('draft' in forRemote(m), false);

// Journal marks union
m = mergeData({ ...base, journaled: ['a'] }, { ...base, journaled: ['b', 'a'] });
assert.deepEqual(m.journaled.sort(), ['a', 'b']);

function finishedCount(x) { return x.blocks.filter((b) => b.status === 'done').length; }
// The recall repo token survives a newer settings edit from a device that never had it.
{
  const withToken = { settings: { categories: [], recallBridge: { repo: 'me/data', token: 't1' } }, settingsUpdatedAt: '2026-12-13T01:00:00Z', sessions: [] };
  const newerNoToken = { settings: { categories: [{ id: 'x' }] }, settingsUpdatedAt: '2026-12-13T02:00:00Z', sessions: [] };
  const m1 = mergeData(newerNoToken, withToken);
  assert.equal(m1.settings.recallBridge.token, 't1');
  assert.equal(m1.settings.categories.length, 1);
  const m2 = mergeData(withToken, newerNoToken);
  assert.equal(m2.settings.recallBridge.token, 't1');
  assert.equal(m2.settings.categories.length, 1);
  const newerToken = { ...newerNoToken, settings: { ...newerNoToken.settings, recallBridge: { repo: 'me/data', token: 't2' } } };
  assert.equal(mergeData(withToken, newerToken).settings.recallBridge.token, 't2');
}

console.log('merge: all tests passed');

// A question deleted on one device stays deleted, even if the other copy has more reviews.
{
  const del = { date: '2026-12-14', reason: 'Too easy', question: 'q' };
  const mm = mergeData(
    { ...base, recall: [{ id: 'q1', reviews: [], deleted: del }] },
    { ...base, recall: [{ id: 'q1', reviews: [{ date: '2026-12-13', gotIt: true }, { date: '2026-12-14', gotIt: true }] }] },
  );
  assert.deepEqual(mm.recall[0].deleted, del);
  assert.equal(mm.recall[0].reviews.length, 2);
}
console.log('merge: deletion tests passed');
