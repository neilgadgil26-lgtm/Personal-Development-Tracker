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
The app's "Run it now" button opens the routines page, where "Run now" does the same job on demand.

<!-- PROMPT START -->
Lock In nightly recall run. Work only in this repository. Don't use any connectors.

1. Read every file under journal/ on the current branch (main). Each .md file is one reflection; its first lines give the date, category and time, followed by Q:/A: pairs and an "[entry <id>]" line. Note photos for an entry are the .jpg files listed on its "Photo:" lines, in the same folder. Look at each photo.

2. Run: git fetch origin claude/recall. If that branch exists, read recall.md from it with: git show origin/claude/recall:recall.md. Collect every id on its "Entry:" lines. Entries whose id is already there are done. If no entries are new, stop and say "Nothing new".

3. For each new entry, write short recall questions from what I learnt: the knowledge answers, the "What did you learn?" answers, new vocabulary (for languages, ask both ways), and anything readable in its note photos. Rules:
   - Many short questions with short answers, each testing one fact, number, word or idea. Up to about 10 per entry, fewer if there is less to ask.
   - Phrase them so they make me recall the fact, e.g. "What share of UK adults receive benefits?" with the answer "About 12.5%".
   - Only use what is in the entry and its photos. Don't add outside facts.
   - Skip entries with nothing to learn (e.g. pure music practice with no knowledge answer).

4. Switch to the questions branch: if origin/claude/recall exists run git checkout -B claude/recall origin/claude/recall, otherwise git checkout --orphan claude/recall, then git rm -rf --cached . and delete the working files, so the branch holds only recall.md.
   Append the new questions to the END of recall.md (create it if missing), without changing anything already there. Use exactly this format for each question, each block ending with a line of three dashes:
Q: <question>
A: <short answer>
Learnt: <the entry's date as YYYY-MM-DD, from its folder name>
Category: <the entry's category, as written in its second line>
Entry: <the entry id>
---

5. Commit only recall.md with the message "Recall questions <today's date>" and run: git push origin claude/recall.

6. Finish with one line: how many new entries you read and how many questions you added.
<!-- PROMPT END -->
