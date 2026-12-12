// Uploads note photos (kept on the device by core/photo-store.js) to the personal Drive's photo folder.
// To place a photo inside the Journal Doc, Google has to fetch it from a link, so the photo is shared
// "anyone with the link" for the few seconds the insert takes, then the sharing is removed again.
import { gfetch, json } from './google-api.js';
import { appendImage, appendText } from './docs-store.js';
import { getPhoto, savePhoto } from '../core/photo-store.js';

const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id';
const DRIVE = 'https://www.googleapis.com/drive/v3/files';

export async function uploadPhoto(localId, folderId) {
  const rec = await getPhoto(localId);
  if (!rec) return null;
  if (rec.driveId) return rec.driveId;
  const meta = { name: `note-${rec.createdAt.slice(0, 10)}-${localId.slice(0, 8)}.jpg`, parents: [folderId], mimeType: 'image/jpeg' };
  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' }));
  form.append('file', rec.blob);
  const res = await gfetch(UPLOAD, { method: 'POST', body: form });
  await savePhoto({ ...rec, uploaded: true, driveId: res.id });
  return res.id;
}

export const driveViewUrl = (driveId) => `https://drive.google.com/file/d/${driveId}/view`;

// Put one photo into the Journal Doc. Falls back to a link if Google can't fetch the image.
export async function placeInJournal(journalId, driveId) {
  let permissionId = null;
  try {
    const perm = await gfetch(`${DRIVE}/${driveId}/permissions?fields=id`, json('POST', { role: 'reader', type: 'anyone' }));
    permissionId = perm.id;
    await appendImage(journalId, `https://drive.google.com/uc?export=view&id=${driveId}`);
    return true;
  } catch {
    await appendText(journalId, `Photo: ${driveViewUrl(driveId)}\n`);
    return false;
  } finally {
    if (permissionId) await gfetch(`${DRIVE}/${driveId}/permissions/${permissionId}`, { method: 'DELETE' }).catch(() => {});
  }
}
