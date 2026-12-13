# Nightly recall routine (Claude Code routine, 2am Europe/London)

This runs as a **Claude Code routine** in the cloud, so the laptop can be off and no Google
connectors are needed. Create it at https://claude.ai/code/routines:

- Repository: the PRIVATE data repo (e.g. `neilgadgil26-lgtm/lockin-data`), not this app repo.
- Schedule: daily, 02:00 Europe/London.
- Connectors: none.
- Prompt: everything between the markers below.

The app copies each reflection to `journal/YYYY-MM-DD/<entry id>.md` (with note photos beside it as
`<entry id>-N.jpg`) on `main`, and reads `recall.md` from the `claude/recall` branch. Routines may
only push to `claude/` branches by default, which is why the questions live there.
The app's "Make questions now" button opens the routines page, where "Run now" does the same job on demand.

<!-- PROMPT START -->
Lock In nightly recall run. Work only in this repository. Don't use any connectors.

1. Read every file under journal/ on the current branch (main). Each .md file is one reflection: its second line gives the date, category and time, then come Q:/A: pairs, an optional "Quiz me:" line and an "[entry <id>]" line. The entry's own photos are the .jpg files named on its "Photo:" lines, in the same folder. Look at each photo.

2. Run: git fetch origin claude/recall. If that branch exists, read recall.md from it with: git show origin/claude/recall:recall.md. Collect every id on its "Entry:" lines. Entries whose id is already there are done. If no entries are new, stop and say "Nothing new".

3. For each new entry, write recall questions. If the entry has a "Quiz me:" line, that is how I want to be quizzed on that entry: follow it first, and let it override the defaults below where they clash. Otherwise:
   - Ask many short questions with short answers, each testing one fact, number, word or idea, from the knowledge answers, the "What did you learn?" answers, new vocabulary (for languages, ask both ways) and anything readable in the photos.
   - Also ask a few wider questions that build on what I logged: the context, connections between things I noted, and well-established background facts closely tied to them. Keep answers short and checkable.
   - Phrase questions so they make me recall the fact, e.g. "What share of UK adults receive benefits?" with the answer "About 12.5%".
   - Skip entries with nothing to learn (e.g. pure music practice with no knowledge answer).
   - Aim for about 5 to 15 questions per entry, depending on how much there is.

4. Picture questions. Ask "What is this?"-style identification questions with a picture whenever recognising something by sight is part of the learning (for example aircraft, buildings, artworks, plants, statues), or whenever the "Quiz me:" line asks for pictures.
   - My own photos: if a photo clearly shows the thing, ask e.g. "What aircraft is this?" and set Image: to the photo's path in the repo, e.g. journal/2026-12-13/<entry id>-1.jpg.
   - Pictures from the internet: for each thing I should recognise, also add 1 or 2 questions with different photos of the same type, so I learn to recognise it in general and not just my own picture. You can't reach the internet from here, so don't try to download anything: name the English Wikipedia article instead and the app fetches the picture. Set Image: to wiki:<exact English Wikipedia article title with underscores>, e.g. wiki:Avro_Lancaster for that article's main photo, and wiki:Avro_Lancaster#2 or wiki:Avro_Lancaster#3 for other photos of the same aircraft. Only use an article whose main subject is exactly that type (not a list, a battle or a manufacturer).
   - The answer is the name, e.g. "Avro Lancaster". Mix the order so the same answer isn't asked twice in a row.

5. Switch to the questions branch: if origin/claude/recall exists run git checkout -B claude/recall origin/claude/recall, otherwise run git checkout --orphan claude/recall, then git rm -rf --cached . and delete the working files (keep .git), so that branch holds only recall.md.
   Append the new questions to the END of recall.md (create it if missing), without changing anything already there. Use exactly this format, each block ending with a line of three dashes. Image: is optional; leave the line out for questions without a picture:
Q: <question>
A: <short answer>
Learnt: <the entry's date as YYYY-MM-DD, from its folder name>
Category: <the category and sub-category from its second line, e.g. Extra · RAF Museum>
Entry: <the entry id>
Image: <journal/... path of my photo, or wiki:Article_Title, or wiki:Article_Title#2>
---

6. Commit recall.md with the message "Recall questions <today's date>" and run: git push origin claude/recall.

7. Finish with one line: how many new entries you read, how many questions you added, and how many had pictures.
<!-- PROMPT END -->
