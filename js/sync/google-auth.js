// Google sign-in with Google Identity Services (token model). No server and no secret: the browser
// gets a short-lived access token (about an hour) for the personal account you pick.
// Scope: drive.file, which only reaches files this app created (its Docs and photo folder), nothing else.
// When the token runs out, the app asks for one tap to reconnect (browsers block sign-in pop-ups
// that don't come from a tap). Your data stays saved on the device meanwhile.
import { CONFIG } from '../core/config.js';

const TOKEN_KEY = 'pdt.google.token';
const CONNECTED_KEY = 'pdt.google.connected';

let tokenClient = null;
let pending = null;
const listeners = new Set();

function loadScript() {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.oauth2) { resolve(); return; }
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Could not load Google sign-in'));
    document.head.appendChild(s);
  });
}

function notify() { listeners.forEach((fn) => fn()); }

export async function initAuth() {
  try {
    await loadScript();
    tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: CONFIG.GOOGLE_CLIENT_ID,
      scope: CONFIG.GOOGLE_SCOPES,
      callback: (resp) => {
        if (resp.error) { pending?.reject(new Error(resp.error)); pending = null; return; }
        const token = { accessToken: resp.access_token, expiresAt: Date.now() + (Number(resp.expires_in) || 3600) * 1000 };
        localStorage.setItem(TOKEN_KEY, JSON.stringify(token));
        localStorage.setItem(CONNECTED_KEY, '1');
        pending?.resolve(token.accessToken);
        pending = null;
        notify();
      },
      error_callback: (err) => { pending?.reject(new Error(err?.type || 'popup_closed')); pending = null; },
    });
  } catch {
    tokenClient = null; // offline: the app still works on the device
  }
}

export function isReady() { return !!tokenClient; }
export function isConnected() { return localStorage.getItem(CONNECTED_KEY) === '1'; }

export function hasValidToken() {
  const t = JSON.parse(localStorage.getItem(TOKEN_KEY) || 'null');
  return !!t && t.expiresAt > Date.now() + 60000;
}

// Call straight from a tap/click handler.
export function signIn() {
  if (!tokenClient) return Promise.reject(new Error('Google sign-in isn’t available right now'));
  return new Promise((resolve, reject) => {
    pending = { resolve, reject };
    tokenClient.requestAccessToken({ prompt: isConnected() ? '' : 'consent' });
  });
}

export async function getAccessToken() {
  const t = JSON.parse(localStorage.getItem(TOKEN_KEY) || 'null');
  if (t && t.expiresAt > Date.now() + 60000) return t.accessToken;
  const err = new Error('Google needs reconnecting');
  err.auth = true;
  throw err;
}

export function expireToken() {
  localStorage.removeItem(TOKEN_KEY);
  notify();
}

export function signOut() {
  const t = JSON.parse(localStorage.getItem(TOKEN_KEY) || 'null');
  if (t && window.google?.accounts?.oauth2) window.google.accounts.oauth2.revoke(t.accessToken, () => {});
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(CONNECTED_KEY);
  localStorage.removeItem('pdt.google.files');
  notify();
}

// A readable reason for a failed sign-in.
export function signInError(err) {
  const m = String(err?.message || '');
  if (m.includes('popup_failed_to_open')) return 'Your browser blocked the Google window. Allow pop-ups for this site, then try again.';
  if (m.includes('popup_closed')) return 'Google sign-in was closed before it finished';
  if (m.includes('access_denied')) return 'Google access wasn’t allowed';
  return `Google sign-in didn’t work (${m || 'unknown error'})`;
}

export function onAuthChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
