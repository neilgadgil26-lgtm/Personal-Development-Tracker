// Run with: node tests/recall.test.mjs
import assert from 'node:assert/strict';
import { parseRecallDoc, dueToday, pendingDueDate } from '../js/logic/recall.js';

const doc = `Lock In — Recall
Some intro text the parser should ignore.
---
Q: What share of UK adults are on benefits?
A: About 12.5%
Learnt: 2026-12-12
Category: General knowledge
Entry: abc
---
Q: Hindi for "water"?
A: Paani
Learnt: 2026-12-10
Entry: def
---
Q: Missing a date
A: So it is skipped
---`;

const qs = parseRecallDoc(doc);
assert.equal(qs.length, 2);
assert.equal(qs[0].answer, 'About 12.5%');
assert.equal(qs[0].category, 'General knowledge');

// Learnt 12th: due 13th, 15th, 19th
const q = qs[0];
assert.equal(pendingDueDate(q, [], '2026-12-12'), null);
assert.equal(pendingDueDate(q, [], '2026-12-13'), '2026-12-13');
assert.equal(pendingDueDate(q, [{ date: '2026-12-13', gotIt: true }], '2026-12-14'), null);
assert.equal(pendingDueDate(q, [{ date: '2026-12-13', gotIt: true }], '2026-12-15'), '2026-12-15');
// Missed days stay due until answered
assert.equal(pendingDueDate(q, [], '2026-12-16'), '2026-12-13');

// Due list for the 13th: the 12th's question (day 1) and the 10th's (day 3)
const due = dueToday(qs, {}, '2026-12-13');
assert.equal(due.length, 2);
assert.equal(due[0].answer, 'Paani'); // oldest first

// Picture questions: Image is optional; same question text with different pictures stays separate.
{
  const pics = parseRecallDoc(`Q: What aircraft is this?
A: Avro Lancaster
Learnt: 2026-12-13
Category: Extra · RAF Museum
Entry: e1
Image: journal/2026-12-13/e1-1.jpg
---
Q: What aircraft is this?
A: Supermarine Spitfire
Learnt: 2026-12-13
Entry: e1
Image: images/spitfire.jpg
---`);
  assert.equal(pics.length, 2);
  assert.equal(pics[0].image, 'journal/2026-12-13/e1-1.jpg');
  assert.notEqual(pics[0].id, pics[1].id);
  assert.equal(qs[0].image, '');
}

console.log('recall: all tests passed');
