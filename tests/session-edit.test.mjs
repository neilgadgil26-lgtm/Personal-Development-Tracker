// Run with: node tests/session-edit.test.mjs
// Changing a running session: reorder what's to come, change times, bring back skipped blocks.
import assert from 'node:assert/strict';
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const S = await import('../js/logic/session.js');
const { blockMinutes } = await import('../js/logic/stats.js');

const rules = [{ minBlockMinutes: 30, reflectMinutes: 5 }, { minBlockMinutes: 20, reflectMinutes: 3 }, { minBlockMinutes: 0, reflectMinutes: 2 }];
const blk = (id, extra = {}) => ({ id, kind: 'category', categoryId: id, categoryName: id, plannedMinutes: 60, openTime: false, status: 'pending', workMs: 0, overspillMs: 0, reflectMs: 0, ...extra });
const mk = () => ({ blocks: [blk('a'), blk('b'), blk('c')], breaks: [], runtime: { index: 0, phase: 'ready', accMs: 0, runningSince: null, onBreak: null } });
const ids = (s) => s.blocks.map((b) => b.id).join('');

// Before starting, the current block can move.
let s = mk();
assert.equal(S.moveBlock(s, 'a', 1), true);
assert.equal(ids(s), 'bac');
assert.equal(S.moveBlock(s, 'b', -1), false); // already first

// Once a block is running it stays put; later ones can still swap.
s = mk();
S.startBlock(s, rules);
assert.equal(S.moveBlock(s, 'a', 1), false);
assert.equal(S.moveBlock(s, 'b', -1), false); // can't jump ahead of the running block
assert.equal(S.moveBlock(s, 'c', -1), true);
assert.equal(ids(s), 'acb');

// Times: the running block's time and reflection change; finished blocks can't.
assert.equal(S.setBlockMinutes(s, 'a', 25, rules), true);
assert.equal(s.blocks[0].plannedMinutes, 25);
assert.equal(s.blocks[0].reflectMinutes, 3);
assert.equal(S.workTargetMs(s.blocks[0]), 22 * 60000);
assert.equal(S.setBlockMinutes(s, 'b', 90, rules), true);
assert.equal(s.blocks[2].plannedMinutes, 90);

// Skip the running block after 10 minutes, then bring it back: it's next, with time kept.
s = mk();
S.startBlock(s, rules);
s.runtime.runningSince = Date.now() - 10 * 60000;
S.skipBlock(s);
assert.equal(s.blocks[0].status, 'skipped');
assert.equal(s.runtime.index, 1);
assert.equal(S.reviveBlock(s, 'a'), true);
assert.equal(ids(s), 'abc');
assert.equal(s.runtime.index, 0);
assert.equal(s.blocks[0].status, 'pending');
assert.equal(s.blocks[0].plannedMinutes, 50);
assert.ok(Math.abs(blockMinutes(s.blocks[0]) - 10) < 0.1);
// ...and when it's done, the earlier 10 minutes still count.
S.startBlock(s, rules);
s.runtime.runningSince = Date.now() - 45 * 60000;
S.checkWorkDone(s);
S.goToReflect(s);
S.completeReflection(s, { answers: [], photos: [], ratings: {} });
assert.ok(Math.abs(blockMinutes(s.blocks[0]) - 55) < 0.1);

// Revive while another block is running: it goes after the running block.
s = mk();
S.skipBlock(s);           // skip a without starting
S.startBlock(s, rules);   // b running
assert.equal(S.reviveBlock(s, 'a'), true);
assert.equal(ids(s), 'bac');
assert.equal(s.runtime.index, 0);
assert.equal(s.blocks[0].status, 'active');

// Revive from the finished screen: the session opens again on that block.
s = mk();
S.skipBlock(s); S.skipBlock(s); S.skipBlock(s);
assert.equal(s.runtime.phase, 'done');
assert.equal(S.reviveBlock(s, 'b'), true);
assert.equal(s.runtime.phase, 'ready');
assert.equal(s.blocks[s.runtime.index].id, 'b');

// Open-time subtasks keep their reflection after them when moved.
const open = (id) => blk(id, { kind: 'subtask', categoryId: 'study', openTime: true, plannedMinutes: null, targetMinutes: 30 });
s = { blocks: [open('o1'), blk('cr', { kind: 'category-reflection', categoryId: 'study', plannedMinutes: null }), blk('x')], breaks: [], runtime: { index: 0, phase: 'ready', accMs: 0, runningSince: null, onBreak: null } };
assert.equal(S.moveBlock(s, 'x', -1), true);
assert.equal(ids(s), 'o1xcr');
assert.equal(S.moveBlock(s, 'o1', 1), true);
assert.equal(ids(s), 'xo1cr');
assert.equal(S.setBlockMinutes(s, 'o1', 45, rules), true);
assert.equal(s.blocks[1].targetMinutes, 45);

// A skipped open-time subtask whose reflection already passed gets a new reflection.
s = { blocks: [open('o1'), blk('cr', { kind: 'category-reflection', categoryId: 'study', plannedMinutes: null }), blk('x')], breaks: [], runtime: { index: 0, phase: 'ready', accMs: 0, runningSince: null, onBreak: null } };
S.skipBlock(s); S.skipBlock(s);
assert.equal(S.reviveBlock(s, 'o1'), true);
const crs = s.blocks.filter((b) => b.kind === 'category-reflection');
assert.equal(crs.length, 2);
assert.ok(s.blocks.indexOf(crs[1]) > s.blocks.findIndex((b) => b.id === 'o1'));

console.log('session-edit: all tests passed');
