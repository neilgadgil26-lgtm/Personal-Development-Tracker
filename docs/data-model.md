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
  "sessions": [{
    "id", "date", "availableMinutes",
    "blocks": [{
      "id", "categoryId", "subcategoryId", "description",
      "plannedMinutes", "openTime", "startedAt", "endedAt",
      "workedMinutes", "overspillMinutes", "skipped",
      "reflection": { "answers": { "question": "answer" }, "photos": ["driveFileId"],
                      "ratings": { "Concentration": "As intended" } }
    }],
    "breaks": [{ "startedAt", "endedAt", "minutes" }]
  }],
  "recall": [{
    "id", "sourceBlockId", "categoryId", "question", "answer",
    "dueDates": ["YYYY-MM-DD"], "reviews": [{ "date", "gotIt" }]
  }]
}
```
