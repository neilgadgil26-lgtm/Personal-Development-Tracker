// Single source of truth inside the app.
// - Holds the full data object (see docs/data-model.md).
// - Mirrors it to localStorage so the app opens instantly and works offline.
// - Every change is also appended to an offline queue that js/sync/sync.js pushes to the Google Doc.
const CACHE_KEY = 'pdt.data.v1';
const QUEUE_KEY = 'pdt.queue.v1';

export const store = {
  data: null,
  loadFromCache() { /* TODO */ },
  saveToCache() { /* TODO */ },
  update(mutator) { /* TODO: apply change, bump updatedAt, save, enqueue, notify */ },
  subscribe(fn) { /* TODO */ },
};
