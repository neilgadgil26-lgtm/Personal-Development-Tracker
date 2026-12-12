// Photo uploads for note pictures in the knowledge question.
// Plan: compress on device, upload to the personal Drive (drive.file scope), then insert the image
// inline in the Doc next to that day's reflection so the 2am Claude task can see it.
// OPEN QUESTION: whether Claude's Docs connector can read images inside a Doc. See README.
export async function compressImage(file) { /* TODO: resize to ~1600px JPEG */ }
export async function uploadPhoto(blob, meta) { /* TODO */ }
export async function insertIntoDoc(docId, photoId, anchor) { /* TODO */ }
