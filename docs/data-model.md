# Data model

All data lives in one Google Doc in the personal account. The Doc has two parts:

1. **Readable section** – recent reflections in plain text, plus note photos inline, so Claude's Docs
   connector (and you) can read it easily.
2. **Data block** – one fenced JSON block between `<<<PDT-DATA` and `PDT-DATA>>>` markers. The app
   reads and writes only this block. Each device keeps a copy in localStorage.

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
  "recall": [{
    "id", "sourceBlockId", "categoryId", "question", "answer",
    "dueDates": ["YYYY-MM-DD"], "reviews": [{ "date", "gotIt" }]
  }]
}
```
