// Reads and writes the master copy: one Google Doc in the personal account.
// Layout of the Doc (see docs/data-model.md):
//   1. A readable section Claude's Docs connector can understand (today's reflections, notes).
//   2. A fenced JSON block holding the full structured data the app parses.
// Uses the Google Docs API (documents.get / documents.batchUpdate) and Drive API to find/create the Doc.
export async function findOrCreateDoc() { /* TODO */ }
export async function readData(docId) { /* TODO: parse the JSON block */ }
export async function writeData(docId, data) { /* TODO: replace JSON block + readable section */ }
