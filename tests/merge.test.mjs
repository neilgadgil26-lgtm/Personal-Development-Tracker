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
console.log('merge: all tests passed');
