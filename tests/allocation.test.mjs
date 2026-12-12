// Run with: node tests/allocation.test.mjs
import assert from 'node:assert/strict';
import {
  splitByRatio, buildDraft, removeCategory, restoreCategory, setMinutes, addSubtask, plannedTotal, reorder,
} from '../js/logic/allocation.js';

const cats = [
  { id: 'study', ratio: 40 }, { id: 'engineering', ratio: 20 }, { id: 'knowledge', ratio: 20 },
  { id: 'music', ratio: 10 }, { id: 'communication', ratio: 10 },
];
const mins = (d) => Object.fromEntries(d.items.map((i) => [i.categoryId, i.minutes]));

// 10h by the default ratios
let d = buildDraft(600, cats);
assert.deepEqual(mins(d), { study: 240, engineering: 120, knowledge: 120, music: 60, communication: 60 });

// Remove three -> Study and Music split 4:1 -> 8h / 2h
d = removeCategory(d, 'communication', cats);
d = removeCategory(d, 'knowledge', cats);
d = removeCategory(d, 'engineering', cats);
assert.deepEqual(mins(d), { study: 480, music: 120 });

// Add one back
d = restoreCategory(d, 'engineering', cats);
assert.equal(plannedTotal(d), 600);

// Rounding always sums to the total
assert.equal(Object.values(splitByRatio(97, cats)).reduce((a, b) => a + b, 0), 97);

// Manual edit
d = setMinutes(buildDraft(600, cats), 'study', 300);
assert.equal(mins(d).study, 300);
assert.equal(plannedTotal(d), 660);

// Subtasks beyond the budget grow the category
d = buildDraft(60, cats); // music = 6m
d = addSubtask(d, 'music', { id: 'a', minutes: 20, openTime: false });
assert.equal(mins(d).music, 20);
d = addSubtask(d, 'music', { id: 'b', openTime: true });
assert.equal(mins(d).music, 20);

// Reorder
d = reorder(d, ['music', 'study', 'engineering', 'knowledge', 'communication']);
assert.equal(d.items[0].categoryId, 'music');

console.log('allocation: all tests passed');
