// The app's files in the personal Google Drive (all created by the app, so drive.file can reach them):
//   - Data Doc:     the master copy. A short note, then the whole data object as JSON between markers.
//                   The app rewrites it freely; it isn't meant for reading.
//   - Journal Doc:  append-only, readable reflections with note photos inline. The 2am Claude task reads it.
//   - Recall Doc:   questions and answers written by the 2am Claude task. The app only reads it.
//   - Photos folder: the original note photos.
// Files are found by an app tag (appProperties), so renaming them in Drive doesn't break anything.
import { CONFIG } from '../core/config.js';
import { gfetch, json } from './google-api.js';

const DRIVE = 'https://www.googleapis.com/drive/v3/files';
const DOCS = 'https://docs.googleapis.com/v1/documents';
const FILES_KEY = 'pdt.google.files';
const START = '<<<LOCKIN-DATA';
const END = 'LOCKIN-DATA>>>';

async function findByTag(tag) {
  const q = `appProperties has { key='lockin' and value='${tag}' } and trashed=false`;
  const res = await gfetch(`${DRIVE}?q=${encodeURIComponent(q)}&fields=files(id,name)&spaces=drive`);
  return res.files?.[0]?.id || null;
}

async function create(tag, name, mimeType, parents) {
  const res = await gfetch(`${DRIVE}?fields=id`, json('POST', {
    name, mimeType, appProperties: { lockin: tag }, ...(parents ? { parents } : {}),
  }));
  return res.id;
}

// Finds (or creates once) the Data Doc, Journal Doc and photo folder. Ids are cached on the device.
export async function ensureFiles() {
  const cached = JSON.parse(localStorage.getItem(FILES_KEY) || 'null');
  if (cached?.data && cached?.journal && cached?.photos && cached?.recall) return cached;
  const files = {
    data: await findByTag('data'),
    journal: await findByTag('journal'),
    recall: await findByTag('recall'),
    photos: await findByTag('photos'),
  };
  if (!files.photos) files.photos = await create('photos', CONFIG.PHOTOS_FOLDER_TITLE, 'application/vnd.google-apps.folder');
  if (!files.data) files.data = await create('data', CONFIG.DATA_DOC_TITLE, 'application/vnd.google-apps.document');
  if (!files.journal) {
    files.journal = await create('journal', CONFIG.JOURNAL_DOC_TITLE, 'application/vnd.google-apps.document');
    await appendText(files.journal, 'Lock In — Journal\nEvery reflection, extra and note photo, newest at the bottom. Written by the Lock In app.\n\n');
  }
  if (!files.recall) {
    files.recall = await create('recall', CONFIG.RECALL_DOC_TITLE, 'application/vnd.google-apps.document');
    await appendText(files.recall, RECALL_HEADER);
  }
  localStorage.setItem(FILES_KEY, JSON.stringify(files));
  return files;
}

const RECALL_HEADER = `Lock In — Recall
Recall questions written each night by Claude from the Lock In Journal. The Lock In app reads this Doc and asks you each question 1, 3 and 7 days after you learnt it.
Format, one block per question, each block ending with a line of three dashes:
Q: the question
A: the short answer
Learnt: YYYY-MM-DD (the Journal entry's date)
Category: the entry's category
Entry: the entry id from the Journal
---
`;

export async function readText(docId) {
  return docText(await getDoc(docId));
}

export function forgetFiles() { localStorage.removeItem(FILES_KEY); }
export const docUrl = (id) => `https://docs.google.com/document/d/${id}/edit`;

async function getDoc(id) {
  return gfetch(`${DOCS}/${id}?fields=body(content(endIndex,paragraph(elements(textRun(content)))))`);
}

function docText(doc) {
  return (doc.body?.content || [])
    .flatMap((c) => c.paragraph?.elements || [])
    .map((e) => e.textRun?.content || '')
    .join('');
}

function endIndex(doc) {
  const content = doc.body?.content || [];
  return content.length ? content[content.length - 1].endIndex : 1;
}

export async function readData(docId) {
  const text = docText(await getDoc(docId));
  const a = text.indexOf(START);
  const b = text.indexOf(END);
  if (a < 0 || b < a) return null; // new, empty Doc
  return JSON.parse(text.slice(a + START.length, b).trim());
}

export async function writeData(docId, data) {
  const doc = await getDoc(docId);
  const end = endIndex(doc);
  const text = 'Lock In app data. This is the master copy the app reads and writes. Please don’t edit it by hand.\n'
    + `${START}\n${JSON.stringify(data)}\n${END}\n`;
  const requests = [];
  if (end > 2) requests.push({ deleteContentRange: { range: { startIndex: 1, endIndex: end - 1 } } });
  requests.push({ insertText: { location: { index: 1 }, text } });
  await gfetch(`${DOCS}/${docId}:batchUpdate`, json('POST', { requests }));
}

export async function appendText(docId, text) {
  await gfetch(`${DOCS}/${docId}:batchUpdate`, json('POST', {
    requests: [{ insertText: { endOfSegmentLocation: {}, text } }],
  }));
}

// Inserts an image from a URL Google can fetch at the end of the Doc.
export async function appendImage(docId, uri) {
  await gfetch(`${DOCS}/${docId}:batchUpdate`, json('POST', {
    requests: [
      { insertInlineImage: { endOfSegmentLocation: {}, uri, objectSize: { width: { magnitude: 360, unit: 'PT' } } } },
      { insertText: { endOfSegmentLocation: {}, text: '\n' } },
    ],
  }));
}
