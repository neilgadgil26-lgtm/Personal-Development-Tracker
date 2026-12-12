// App-wide constants. No secrets live here: an OAuth *client ID* is public by design.
export const CONFIG = {
  GOOGLE_CLIENT_ID: '765808326478-ij27e3f9drb8di0v0mo5m4nm0ubcoahe.apps.googleusercontent.com',
  GOOGLE_SCOPES: [
    'https://www.googleapis.com/auth/drive.file',   // only files this app creates
  ].join(' '),
  DATA_DOC_TITLE: 'Lock In — Data (app only, do not edit)',
  JOURNAL_DOC_TITLE: 'Lock In — Journal',
  RECALL_DOC_TITLE: 'Lock In — Recall',
  PHOTOS_FOLDER_TITLE: 'Lock In — Note photos',
  TIMEZONE: 'Europe/London',
  DAILY_GUIDELINE_MINUTES: 600,    // the 10h guideline shown in History
  CLAUDE_NEW_CHAT_URL: 'https://claude.ai/new?q=',  // "Generate now" deep link
  IOS_SHORTCUT_NAME: 'Lock In Timer',
};
