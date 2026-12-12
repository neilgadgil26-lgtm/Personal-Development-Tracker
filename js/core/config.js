// App-wide constants. No secrets live here: an OAuth *client ID* is public by design.
export const CONFIG = {
  GOOGLE_CLIENT_ID: '',            // TODO: from Google Cloud Console (see docs/setup.md)
  GOOGLE_SCOPES: [
    'https://www.googleapis.com/auth/drive.file',   // only files this app creates
  ].join(' '),
  DATA_DOC_TITLE: 'Personal Development Tracker — Data',
  TIMEZONE: 'Europe/London',
  DAILY_GUIDELINE_MINUTES: 600,    // the 10h guideline shown in History
  CLAUDE_NEW_CHAT_URL: 'https://claude.ai/new?q=',  // "Generate now" deep link
  IOS_SHORTCUT_NAME: 'Lock In Timer',
};
