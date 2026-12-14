// Landing page: tagline + "Start a self-development session" + "View self-development history".
import { store } from '../core/store.js';
import { go } from '../core/router.js';
import { esc, formatMinutes, dayKey, pick } from '../core/ui.js';
import { minutesOnDay } from '../logic/stats.js';
import { isConnected } from '../sync/google-auth.js';
import { recallBank } from '../sync/sync.js';
import { dueToday } from '../logic/recall.js';
import { dropUnreflected } from '../logic/session.js';
import { retriesLeft } from './recall.js';

const TAGLINES = [
  'Ready to lock in?',
  'Little bits. Every day.',
  'Show up. Lock in.',
  'Today counts.',
  'Consistency beats intensity.',
  'Be who you said you’d be.',
];

export function render(root) {
  const active = store.activeSession();
  const main = store.data.sessions.filter((s) => s.type !== 'extra');
  const today = minutesOnDay(main, dayKey());
  const sessionsToday = main.filter((s) => s.date === dayKey() && s.blocks.length).length;
  const reviews = Object.fromEntries((store.data.recall || []).map((r) => [r.id, r.reviews || []]));
  const dueCount = dueToday(recallBank(), reviews, dayKey()).length + retriesLeft();

  root.innerHTML = `
    <section class="hero">
      <div class="tagline">${esc(pick(TAGLINES))}</div>
      <p class="sub">Plan it, time it, reflect on it.</p>
    </section>
    ${dueCount ? `<a class="btn btn-primary btn-block" href="#/recall" style="margin-bottom:14px">${dueCount} recall question${dueCount === 1 ? '' : 's'} waiting →</a>` : ''}
    <div class="home-actions">
      ${active ? `<button class="btn btn-primary btn-big" data-act="resume">${active.retro ? 'Finish reflecting on your logged session' : 'Resume current session'}</button>` : ''}
      <button class="btn ${active ? '' : 'btn-primary'} btn-big" data-act="start">
        Start a self-development session
      </button>
      <button class="btn btn-big" data-act="history">View self-development history</button>
      <button class="btn btn-ghost" data-act="log">+ Log a past session</button>
      <button class="btn btn-ghost" data-act="extra">+ Add something extra</button>
    </div>
    <div class="stat-strip">
      <div class="stat"><div class="v">${formatMinutes(today)}</div><div class="k">Today</div></div>
      <div class="stat"><div class="v">${sessionsToday}</div><div class="k">Sessions today</div></div>
      <div class="stat"><div class="v">10h</div><div class="k">Daily guideline</div></div>
    </div>
    ${isConnected() ? '' : '<a class="btn btn-ghost btn-block" href="#/settings" style="margin-top:14px">Connect Google to back up and sync →</a>'}
  `;

  root.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'resume') go('run');
    if (act === 'start') {
      if (active && !confirm('A session is still running. Start planning a new one anyway? The current one will be ended.')) return;
      if (active) store.update((d) => { endSessionInData(d); });
      go('plan');
    }
    if (act === 'history') go('history');
    if (act === 'extra') go('extra');
    if (act === 'log') go('log');
  });
}

function endSessionInData(d) {
  const s = d.sessions.find((x) => x.id === d.activeSessionId);
  if (s?.retro) { dropUnreflected(d, s.id); return; } // unreflected logged activities aren't kept
  if (s) {
    s.status = 'ended';
    s.endedAt = new Date().toISOString();
  }
  d.activeSessionId = null;
}
