// Run with: node tests/time-edit.test.mjs
// Correcting a logged block's time afterwards.
import assert from 'node:assert/strict';
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const S = await import('../js/logic/session.js');
const { blockMinutes, totals } = await import('../js/logic/stats.js');
const { mergeData } = await import('../js/logic/merge.js');

const min = 60000;
const mk = () => ({ id: 's1', endedAt: '2026-12-16T10:00:00Z', breaks: [], blocks: [
  { id: 'b1', status: 'done', workMs: 55 * min, overspillMs: 130 * min, reflectMs: 5 * min, overspilled: true },
] });

// Left running for 2 hours: 3h10m down to 1h10m comes off the overspill first.
let s = mk();
assert.equal(S.setBlockTotal(s, 'b1', 70), true);
const b = s.blocks[0];
assert.equal(blockMinutes(b), 70);
assert.equal(b.overspillMs, 10 * min);
assert.equal(b.workMs, 55 * min);
assert.equal(b.originalMs, 190 * min);
assert.ok(s.editedAt);
assert.equal(totals([s]).overspillMinutes, 10);

// Cutting further takes from work, then reflection; overspill flag clears.
S.setBlockTotal(s, 'b1', 3);
assert.equal(blockMinutes(b), 3);
assert.equal(b.overspillMs, 0);
assert.equal(b.workMs, 0);
assert.equal(b.reflectMs, 3 * min);
assert.equal(b.overspilled, false);
assert.equal(b.originalMs, 190 * min); // the first original is kept

// Putting time back adds to work; zero is allowed.
S.setBlockTotal(s, 'b1', 20);
assert.equal(blockMinutes(b), 20);
S.setBlockTotal(s, 'b1', 0);
assert.equal(blockMinutes(b), 0);
assert.equal(S.setBlockTotal(s, 'b1', -5), false);

// The corrected copy wins over the older synced copy, on both devices.
s = mk();
const old = JSON.parse(JSON.stringify(s));
S.setBlockTotal(s, 'b1', 70);
const base = { settings: {}, recall: [], photos: [], journaled: [] };
assert.equal(blockMinutes(mergeData({ ...base, sessions: [s] }, { ...base, sessions: [old] }).sessions[0].blocks[0]), 70);
assert.equal(blockMinutes(mergeData({ ...base, sessions: [old] }, { ...base, sessions: [s] }).sessions[0].blocks[0]), 70);

console.log('time-edit: all tests passed');
