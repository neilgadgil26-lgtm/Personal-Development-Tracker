# Daily recall task (Claude scheduled task, 2am Europe/London)

Paste this as the prompt of a Claude scheduled task that runs daily at 02:00 Europe/London.
Connectors it may use: **Google Docs** and **Google Calendar** on the personal account only.
It must not use any other Google connector.
The app's "Generate now" button opens Claude with this same prompt, so it can also be run by hand.

---

<!-- TODO: finalise wording once the Doc layout is built. Draft: -->

1. Open the Google Doc titled "Lock In — Journal" (personal account). Never open "Lock In — Data".
2. Read the entries added since the last run. Each entry starts with a line of ─ characters and ends
   with "[entry <id>]". Use the knowledge answers, the note photos placed under the entry, and
   vocabulary for Communication. Entries marked "· extra" (e.g. a film) count too: quiz on their
   "What did you learn?" answers on the same spaced-repetition schedule.
3. Write many short recall questions, each with a short answer. Prefer fast, specific questions
   over long ones. Tag each with its category, sub-category and source date.
4. Schedule each learning for review after 1, 3 and 7 days (spaced repetition). Include questions
   already due from earlier days. Cap the day at ~100 questions.
5. Save the questions where the app reads them (format defined in step 8).
6. Create a Google Calendar event on the personal calendar at 09:00 today:
   "N recall questions ready" with a link to the app's Recall page.
7. If nothing new was logged and nothing is due, do nothing.
