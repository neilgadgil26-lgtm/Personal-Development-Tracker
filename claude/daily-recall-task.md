# Daily recall task (Claude scheduled task, 2am Europe/London)

Set this up as a Claude scheduled task that runs **daily at 02:00 Europe/London**, using the prompt
between the markers below. It needs Claude's **Google Docs** and **Google Calendar** connectors signed
in to the **personal** Google account. It must not use any other Google connector.
The app's "Generate questions now" button opens Claude with this same prompt.

The app lives at https://neilgadgil26-lgtm.github.io/Personal-Development-Tracker/

<!-- PROMPT START -->
Lock In daily recall run. Use only the Google Docs and Google Calendar connectors on my personal Google account. Don't use Google Drive or Google Sheets.

1. Open the Google Doc "Lock In — Journal" and the Google Doc "Lock In — Recall". Never open or edit "Lock In — Data".

2. In the Journal, each entry starts with a line of ─ characters and ends with "[entry <id>]". Find every entry whose id does NOT already appear on an "Entry:" line in the Recall Doc. These are the new entries. If there are none, skip to step 5.

3. For each new entry, write short recall questions from what I learnt: the knowledge answers, the "What did you learn?" answers, new vocabulary (for languages, ask both ways), and anything readable in the note photos under the entry. Rules:
   - Many short questions with short answers, each testing one fact, number, word or idea. Up to about 10 per entry, fewer if there is less to ask.
   - Phrase questions so they make me recall the fact, e.g. "What share of UK adults receive benefits?" with the answer "About 12.5%".
   - Only use what is in the entry. Don't add outside facts.
   - Skip entries with nothing to learn (e.g. pure music practice with no knowledge answer).

4. Append the questions to the END of the Recall Doc, without changing anything already there. Use exactly this format for each question, with each block ending in a line of three dashes:
Q: <question>
A: <short answer>
Learnt: <the entry's date as YYYY-MM-DD>
Category: <the entry's category, e.g. General knowledge or Extra · Film>
Entry: <the entry id>
---

5. Count the questions due today (Europe/London). A question is due today if its "Learnt" date is exactly 1, 3 or 7 days before today. Then create an event on my personal Google Calendar today from 09:00 to 09:10 Europe/London, titled "Lock In: <N> recall questions", with the description "Open https://neilgadgil26-lgtm.github.io/Personal-Development-Tracker/#/recall". If N is 0, don't create an event. If an event with the same title already exists today, don't create another.

6. Finish with one line: how many new entries you read, how many questions you added, and N.
<!-- PROMPT END -->
