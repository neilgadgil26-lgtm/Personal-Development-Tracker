// Recall questions: parsing what Claude writes into the Recall Doc, and spaced repetition.
//
// Claude only writes each question once, with the date the thing was learnt. The app does the
// spacing: a question comes back 1, 3 and 7 days after it was learnt (REVIEW_DAYS). A due question
// stays due until it is answered, oldest first, with at most DAILY_CAP shown per day.
//
// Recall Doc format (one block per question, blocks separated by a line of three dashes):
//   Q: What share of UK adults are on benefits?
//   A: About 12.5%
//   Learnt: 2026-12-12
//   Category: General knowledge
//   Entry: <entry id from the Journal>
//   Image: journal/2026-12-13/<id>-1.jpg   (optional picture: a path in the recall repo,
//          wiki:Avro_Lancaster or wiki:Avro_Lancaster#2 for Wikipedia photos, or an https:// link)
//   ---

export const REVIEW_DAYS = [1, 3, 7];
export const DAILY_CAP = 100;

function hash(text) {
  let h = 5381;
  for (let i = 0; i < text.length; i += 1) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

export function parseRecallDoc(text) {
  const out = [];
  const seen = new Set();
  String(text || '').split(/\n\s*-{3,}\s*(?:\n|$)/).forEach((chunk) => {
    const fields = {};
    let last = null;
    chunk.split('\n').forEach((raw) => {
      const line = raw.replace(/\u000b/g, '\n').trimEnd();
      const m = line.match(/^\s*(Q|A|Learnt|Category|Entry|Image)\s*:\s*(.*)$/i);
      if (m) {
        last = m[1].toLowerCase();
        fields[last] = m[2].trim();
      } else if (last && line.trim() && (last === 'q' || last === 'a')) {
        fields[last] += `\n${line.trim()}`; // answer running onto a second line
      }
    });
    const learnt = (fields.learnt || '').match(/\d{4}-\d{2}-\d{2}/)?.[0];
    if (!fields.q || !fields.a || !learnt) return;
    const id = hash(`${fields.entry || ''}|${fields.q}|${fields.image || ''}`);
    if (seen.has(id)) return;
    seen.add(id);
    out.push({ id, question: fields.q, answer: fields.a, learnt, category: fields.category || '', entry: fields.entry || '', image: fields.image || '' });
  });
  return out;
}

export function addDays(day, n) {
  const d = new Date(`${day}T12:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// The review date a question is waiting on today, or null if nothing is due.
// reviews: [{ date: 'YYYY-MM-DD', gotIt }]
export function pendingDueDate(q, reviews, today) {
  const dues = REVIEW_DAYS.map((n) => addDays(q.learnt, n)).filter((d) => d <= today);
  const unanswered = dues.filter((d) => !(reviews || []).some((r) => r.date >= d));
  return unanswered.length ? unanswered[0] : null;
}

// Questions to ask today, oldest due first, capped.
export function dueToday(questions, reviewsById, today) {
  return questions
    .map((q) => ({ ...q, due: pendingDueDate(q, reviewsById[q.id], today) }))
    .filter((q) => q.due)
    .sort((a, b) => a.due.localeCompare(b.due) || a.learnt.localeCompare(b.learnt))
    .slice(0, DAILY_CAP);
}

// How many questions will be due on a given day (used for the summary and by the 2am task).
export function countDueOn(questions, day) {
  return questions.filter((q) => REVIEW_DAYS.some((n) => addDays(q.learnt, n) === day)).length;
}
