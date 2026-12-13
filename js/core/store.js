// Single source of truth inside the app.
// - Holds the full data object (see docs/data-model.md).
// - Mirrors it to localStorage so the app opens instantly, survives refreshes and works offline.
// - Records that there are unsynced changes, which js/sync/sync.js pushes to the Google Doc (step 7).
import {
  DEFAULT_CATEGORIES, DEFAULT_CATEGORY_QUESTIONS, DEFAULT_REFLECTION_RULES, DEFAULT_RATING_METRICS,
} from './defaults.js';

const CACHE_KEY = 'pdt.data.v1';
const QUEUE_KEY = 'pdt.queue.v1';

export function freshData() {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    settingsUpdatedAt: null, // null = untouched defaults, so a new device never overwrites synced settings
    settings: {
      categories: DEFAULT_CATEGORIES.map((c, i) => ({
        ...c, questions: [...(DEFAULT_CATEGORY_QUESTIONS[c.id] || [])], order: i,
      })),
      subcategories: [],
      reflectionRules: DEFAULT_REFLECTION_RULES.map((r) => ({ ...r })),
      ratingMetrics: [...DEFAULT_RATING_METRICS],
    },
    sessions: [],
    recall: [],
    photos: [],             // [{ id, driveId, blockId }] note photos uploaded to Drive
    journaled: [],          // block ids already written to the Journal Doc
    bridged: [],            // block ids already pushed to the private recall repo
    draft: null,            // the plan being edited before pressing play
    activeSessionId: null,  // the session currently running, if any
  };
}

const listeners = new Set();

export const store = {
  data: null,

  loadFromCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      this.data = raw ? { ...freshData(), ...JSON.parse(raw) } : freshData();
    } catch {
      this.data = freshData();
    }
    if (!localStorage.getItem(CACHE_KEY)) this.saveToCache();
  },

  saveToCache() {
    localStorage.setItem(CACHE_KEY, JSON.stringify(this.data));
  },

  // store.update(d => { d.settings.x = 1; })
  update(mutator) {
    const settingsBefore = JSON.stringify(this.data.settings);
    mutator(this.data);
    this.data.updatedAt = new Date().toISOString();
    if (JSON.stringify(this.data.settings) !== settingsBefore) this.data.settingsUpdatedAt = this.data.updatedAt;
    this.saveToCache();
    this.markDirty();
    listeners.forEach((fn) => fn(this.data, { fromSync: false }));
  },

  // Swap in a whole data object (a backup restore, or the merged copy from Google).
  // `fromSync` means it came from Google, so it isn't queued to be sent back.
  replaceAll(data, { fromSync = false } = {}) {
    this.data = { ...freshData(), ...data };
    this.saveToCache();
    if (!fromSync) this.markDirty();
    listeners.forEach((fn) => fn(this.data, { fromSync }));
  },

  markDirty() {
    const queue = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
    queue.push(new Date().toISOString());
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue.slice(-50)));
  },
  isDirty() { return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]').length > 0; },
  clearDirty() { localStorage.removeItem(QUEUE_KEY); },

  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  // Convenience getters
  get settings() { return this.data.settings; },
  categories() { return [...this.data.settings.categories].sort((a, b) => a.order - b.order); },
  category(id) { return this.data.settings.categories.find((c) => c.id === id); },
  activeSession() { return this.data.sessions.find((s) => s.id === this.data.activeSessionId) || null; },
};
