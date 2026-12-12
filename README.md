# Personal Development Tracker

A mobile-first web app for planning, timing and reflecting on daily self-development, with
next-day recall questions to make the learning stick. Built for iPhone Safari first, and it
works on the Windows laptop too.

## Design in one minute

- **Static app, no server.** Plain HTML, CSS and JavaScript modules (no build step), installable
  as a PWA and hosted on GitHub Pages, so it works with the laptop off.
- **No paid API.** The app never calls an AI model. Question writing is done by a Claude
  scheduled task on the Claude Pro plan.
- **Data.** The master copy is a Google Doc in the personal Google account, which the app reads
  and writes after Google sign-in. A second Doc, the Journal, holds every reflection in readable
  form with note photos inline for the Claude task. Each device keeps a local copy, so the app
  opens instantly, works offline, survives refreshes and syncs between phone and laptop.
- **Recall loop.** At 2am a Claude scheduled task reads the day's reflections and note photos
  from the Doc, writes short questions and answers on a 1/3/7-day spaced repetition schedule
  (up to ~100 a day), saves them back to the Doc, and adds a 9am Calendar event as the nudge.
  The app shows them with click-to-reveal answers. "Generate now" opens Claude with the prompt ready.
- **Timers.** Timestamp-based timers that survive reloads, with the screen kept awake and a loud
  alarm. iPhone pages can't ring while locked, so there is one tap to start a real Clock timer
  through an iOS Shortcut. On the laptop the browser tab rings.

## Flow

Home → enter available time → allocation by ratios (remove, edit, reorder, add subtasks)
→ play → motivational line → 3-2-1 → block timer → alarm → optional overspill → reflection
(questions, photo of notes, ratings) → next block. History and Settings sit alongside.

## Folder map

| Path | Role |
|---|---|
| `index.html`, `manifest.webmanifest`, `sw.js` | App shell, install metadata, offline cache |
| `css/styles.css` | Light-blue mobile-first theme |
| `js/main.js` | Boot: cache → router → sign-in → sync |
| `js/core/` | Config, defaults, router, store (local cache + queue), UI helpers |
| `js/logic/` | Pure rules: allocation, reflection, stats, recall schedule, motivation |
| `js/sync/` | Google sign-in, Doc read/write, photo upload, sync engine |
| `js/timer/` | Timer, alarm, wake lock, iOS Shortcut hand-off |
| `js/views/` | One file per screen |
| `claude/daily-recall-task.md` | Prompt for the 2am Claude scheduled task |
| `docs/` | Data model and one-off setup steps |

## Open questions

1. **Images in the Doc.** Photos are inserted into the Journal Doc (confirmed working). Whether
   Claude's Google Docs connector reads text in those images is checked on the first nightly run.
2. **Hosting.** GitHub Pages from the public repo. The repo holds only code; all data lives on
   the device and in the personal Google Drive.

## Status

All steps are built: home, planning, timers, reflection, settings, history, extras, Google
sign-in with Doc sync, recall questions, offline support, and hosting on GitHub Pages.
Remaining one-off setup is in `docs/setup.md`.

## Running it locally

Any static file server works, for example `python -m http.server 8000` in this folder, then open
http://localhost:8000. Logic tests: `node tests/allocation.test.mjs`, `node tests/merge.test.mjs` and `node tests/recall.test.mjs`.
