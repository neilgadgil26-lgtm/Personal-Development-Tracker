// Run with: node tests/retro.test.mjs
// Sessions logged afterwards: built straight into reflection, each activity in turn, exact time kept.
import assert from 'node:assert/strict';
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const S = await import('../js/logic/session.js');
const { blockMinutes } = await import('../js/logic/stats.js');
const { mergeData } = await import('../js/logic/merge.js');

const study = { id: 'study', name: 'Study' };
const sub = { id: 'thermo', name: 'Thermodynamics' };
const mk = () => S.retroSession('2026-12-12', [
  { category: study, subcategory: sub, description: 'Chapter 4', minutes: 90 },
  { category: { id: 'music', name: 'Music' }, subcategory: null, description: '', minutes: 30 },
]);

let s = mk();
assert.equal(s.retro, true);
assert.equal(s.date, '2026-12-12');
assert.equal(s.runtime.phase, 'reflect');
assert.equal(s.blocks[0].status, 'active');
assert.equal(s.blocks[0].kind, 'subtask');
assert.equal(s.blocks[0].subcategoryName, 'Thermodynamics');
assert.equal(s.blocks[1].kind, 'category');

// First reflection: time stays exactly as entered, and the next activity goes straight to reflection.
const refl = { answers: [{ question: 'q', answer: 'a' }], photos: [], ratings: {} };
S.completeReflection(s, refl);
assert.equal(blockMinutes(s.blocks[0]), 90);
assert.equal(s.blocks[0].status, 'done');
assert.equal(s.runtime.index, 1);
assert.equal(s.runtime.phase, 'reflect');
assert.equal(s.blocks[1].status, 'active');

S.completeReflection(s, refl);
assert.equal(s.runtime.phase, 'done');
assert.equal(s.blocks.reduce((t, b) => t + blockMinutes(b), 0), 120);

// Stopping part way keeps what was reflected on.
s = mk();
S.completeReflection(s, refl);
let d = { sessions: [s], activeSessionId: s.id };
S.dropUnreflected(d, s.id);
assert.equal(d.activeSessionId, null);
assert.equal(d.sessions[0].blocks.length, 1);
assert.equal(d.sessions[0].status, 'complete');

// Cancelling before any reflection leaves an empty cancelled session that beats a synced copy.
s = mk();
const synced = JSON.parse(JSON.stringify(s));
d = { sessions: [s], activeSessionId: s.id };
S.dropUnreflected(d, s.id);
assert.equal(d.sessions[0].status, 'cancelled');
assert.equal(d.sessions[0].blocks.length, 0);
const base = { settings: {}, recall: [], photos: [], journaled: [] };
const otherDevice = mergeData({ ...base, sessions: [synced] }, { ...base, sessions: d.sessions });
assert.equal(otherDevice.sessions[0].status, 'cancelled');
const thisDevice = mergeData({ ...base, sessions: d.sessions }, { ...base, sessions: [synced] });
assert.equal(thisDevice.sessions[0].status, 'cancelled');

console.log('retro: all tests passed');
