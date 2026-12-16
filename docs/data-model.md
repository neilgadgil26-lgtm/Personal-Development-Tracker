# Data model

The app creates three things in the personal Google Drive (it can't see anything else):

1. **Lock In — Data** (Google Doc) – the master copy: a one-line note, then the data object below as
   JSON between `<<<LOCKIN-DATA` and `LOCKIN-DATA>>>`. The app rewrites it on every sync.
   Each device keeps a copy in localStorage and merges with this one (`js/logic/merge.js`).
2. **Lock In — Journal** (Google Doc) – append-only, readable entries: one per reflection or extra,
   with the questions and answers, ratings and note photos inline. The 2am Claude task reads this.
3. **Lock In — Recall** (Google Doc) – questions written each night by the Claude task, in the
   `Q: / A: / Learnt: / Category: / Entry: / ---` format (see `js/logic/recall.js`). The app only
   reads it, and caches the parsed questions on the device. The app does the 1/3/7-day spacing.
4. **Lock In — Note photos** (folder) – the original photos.

```jsonc
{
  "version": 1,
  "updatedAt": "ISO time",
  "settings": {
    "categories": [{ "id", "name", "ratio", "knowledgeQuestion", "questions": [], "order" }],
    "subcategories": [{ "id", "categoryId", "name" }],
    "reflectionRules": [{ "minBlockMinutes", "reflectMinutes" }],
    "ratingMetrics": ["Concentration", "Productivity", "Distraction"]
  },
  "draft": null,             // plan being edited (device only, before play)
  "activeSessionId": null,
  "sessions": [{
    "id", "type": "extra" /* only for "Add something extra" entries */, "date": "YYYY-MM-DD",
    "createdAt", "endedAt", "status": "active|complete|ended",
    "availableMinutes", "plan": { /* the plan as it was when play was pressed */ },
    "blocks": [{
      "id", "kind": "category|subtask|category-reflection",
      "categoryId", "categoryName", "subcategoryId", "subcategoryName", "description",
      "plannedMinutes", "openTime", "targetMinutes", "reflectMinutes",
      "status": "pending|active|done|skipped", "skipReason", "startedAt", "endedAt",
      "workMs", "overspillMs", "reflectMs", "overspilled",
      "reflection": {
        "answers": [{ "question", "answer" }],
        "photos": ["photoId"],              // on-device IndexedDB ids until Drive upload (step 7)
        "ratings": { "Concentration": "As intended" }
      }
    }],
    "breaks": [{ "blockId", "startedAt", "endedAt", "ms" }],
    "runtime": { "index", "phase": "ready|work|alarm|overspill|reflect|done", "accMs", "runningSince", "onBreak" }
  }],
  "settingsUpdatedAt": null,  // when settings last changed (null = untouched defaults)
  "photos": [{ "id", "driveId", "blockId" }],   // note photos uploaded to Drive
  "journaled": ["blockId"],                       // entries already written to the Journal
  "recall": [{ "id" /* question id from the Recall Doc */, "reviews": [{ "date", "gotIt" }] }]
}
```

## Reflection extras

- `reflection.quizHow` (optional): the user's note on how to be quizzed on this entry. Written into
  the journal as a `Quiz me:` line, which the nightly routine follows.
- Recall questions may carry `Image:` – a repo path (the user's own photo under `journal/`), a
  Wikipedia reference `wiki:Article_Title` / `wiki:Article_Title#2` (the app fetches the article's
  main photo, or the main photo of the same article in another language), or an https link.
  Pictures are cached in the browser (`lockin-recall-images`) so recall works offline.

## Sessions logged afterwards

- "Log a past session" creates a session with `retro: true` and the chosen `date`. Each activity is a
  block whose `workMs` is the time entered, with `reflectMs` 0, so the time logged is exactly what
  was entered. It starts in the `reflect` phase and goes through each block's reflection in turn
  (same questions as a live session). It counts in the main totals and target ratios.
- Stopping part way keeps the activities already reflected on and drops the rest.

## Recall retries and deleted questions

- A missed question is asked again at the end, once every other question has been asked, and keeps
  coming back until you get it. The retry queue and today's tally are kept in
  localStorage (`pdt.recallRetry`); retry answers are stored as reviews with `retry: true`.
- Deleting a question sets `recall[i].deleted = { date, reason, question, answer, category, entry, image }`.
  It drops out of the bank on every device (a deletion on either side survives a merge), and is
  pushed to the recall repo as `feedback/deleted/<date>-<id>.md`, which the nightly routine reads
  to learn what not to write.

## Changing a running session

- Blocks still to come can be moved up or down and given a new time (for open-time subtasks, a new
  target). The running block's time can change too; its reflection length is recalculated.
- A skipped block can be brought back: it moves to be next, its earlier time is kept in `carryMs`
  (counted in totals) and its planned time becomes what was left, at least 5 minutes.

## Correcting logged time

- History lets you change a finished block's logged time (e.g. a timer left running while away).
  The difference comes off overspill first, then work, then earlier brought-back time, then
  reflection, so totals and overspill stay consistent. The first original total is kept in
  `originalMs`, and the session gets `editedAt` so the corrected copy wins when devices sync.
