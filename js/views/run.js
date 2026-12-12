// Running a session: motivational line -> 3-2-1 countdown -> block timer -> loud alarm.
// After the alarm: "Keep going" starts the overspill stopwatch, or go straight to reflection.
// Also: take a break (own logged timer), skip a block (logged), end the session early,
// and hand the timer to the iPhone Clock (rings when locked) or open the Windows Clock.
import { store } from '../core/store.js';
import { go } from '../core/router.js';
import { esc, formatMinutes, formatClock } from '../core/ui.js';
import * as S from '../logic/session.js';
import { nextLine } from '../logic/motivation.js';
import { elapsedMs, createTicker } from '../timer/timer.js';
import * as alarm from '../timer/alarm.js';
import { keepAwake, release } from '../timer/wakelock.js';
import { isIOS, isWindows, startClockTimer, openWindowsClock } from '../timer/ios-shortcut.js';
import { blockMinutes } from '../logic/stats.js';

const PLAY_ICON = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z"/></svg>';

let root = null;
let stopTicker = null;
let countdownTimer = null;
let lastPhaseKey = '';
let motivation = '';

export function render(el, params) {
  root = el;
  lastPhaseKey = '';
  motivation = nextLine();
  root.addEventListener('click', onClick);
  const s = store.activeSession();
  if (s && params.start && s.runtime.phase === 'ready') {
    history.replaceState(null, '', '#/run');
    beginCountdown();
    return;
  }
  draw();
  stopTicker = createTicker(tick);
}

export function destroy() {
  if (stopTicker) stopTicker();
  stopTicker = null;
  clearTimeout(countdownTimer);
  document.body.classList.remove('alarm-flash');
}

function session() { return store.activeSession(); }
function mutate(fn) { store.update(() => fn(session())); }

function tick() {
  const s = session();
  if (!s) return;
  if (s.runtime.phase === 'work' && S.checkWorkDone(s)) {
    store.update(() => {}); // persist the switch to the alarm
    alarm.ring();
  }
  if (s.runtime.phase === 'reflect') { go('reflect'); return; }
  const key = `${s.runtime.index}|${s.runtime.phase}|${!!s.runtime.onBreak}`;
  if (key !== lastPhaseKey) draw();
  else updateClock();
}

// ---------------------------------------------------------------------------

function draw() {
  const s = session();
  if (!s) {
    root.innerHTML = `<div class="empty">No session is running.<br><br><button class="btn btn-primary" data-act="home">Go home</button></div>`;
    release();
    return;
  }
  const rt = s.runtime;
  lastPhaseKey = `${rt.index}|${rt.phase}|${!!rt.onBreak}`;
  const b = S.currentBlock(s);
  document.body.classList.toggle('alarm-flash', rt.phase === 'alarm');

  if (rt.phase === 'done') { root.innerHTML = doneHtml(s); release(); alarm.cancel(); return; }
  if (rt.phase === 'reflect') { go('reflect'); return; }

  if (rt.phase === 'work' || rt.phase === 'overspill') {
    keepAwake();
    if (rt.phase === 'work' && !rt.onBreak && !b.openTime) {
      alarm.scheduleAt(Date.now() + (S.workTargetMs(b) - elapsedMs(rt)));
    } else {
      alarm.cancel();
    }
  } else if (rt.phase !== 'alarm') {
    alarm.cancel();
  }

  let body = '';
  if (rt.onBreak) body = breakHtml();
  else if (rt.phase === 'ready') body = readyHtml(b);
  else if (rt.phase === 'work') body = workHtml(b);
  else if (rt.phase === 'alarm') body = alarmHtml(b);
  else if (rt.phase === 'overspill') body = overspillHtml();

  root.innerHTML = `
    <div class="run-screen">
      ${headerHtml(b)}
      ${body}
    </div>
    ${queueHtml(s)}
  `;
  updateClock();
}

function headerHtml(b) {
  const title = b.kind === 'subtask' ? b.subcategoryName : b.kind === 'category-reflection' ? 'Reflection' : b.categoryName;
  return `
    ${b.kind === 'category' ? '' : `<div class="run-cat">${esc(b.categoryName)}</div>`}
    <div class="run-title">${esc(title)}</div>
    ${b.description ? `<div class="run-desc">${esc(b.description)}</div>` : ''}
  `;
}

function readyHtml(b) {
  let info;
  if (b.kind === 'category-reflection') info = 'Reflect on your open-time subtasks';
  else if (b.openTime) info = `Open time${b.targetMinutes ? ` · aim for about ${formatMinutes(b.targetMinutes)}` : ''}`;
  else info = `${formatMinutes(b.plannedMinutes)}, including reflection at the end`;
  return `
    <p class="muted">${esc(info)}</p>
    <div class="motivation">${esc(motivation)}</div>
    <div class="play-wrap">
      ${b.kind === 'category-reflection'
        ? '<button class="btn btn-primary btn-big" data-act="go">Start reflection</button>'
        : `<button class="play-btn" data-act="go" aria-label="Start">${PLAY_ICON}</button>`}
    </div>
    <div class="run-actions">
      <div class="row">
        <button class="btn" data-act="skip">Skip this</button>
        <button class="btn btn-ghost" data-act="end">End session</button>
      </div>
    </div>
  `;
}

function workHtml(b) {
  const clockBtns = [];
  if (!b.openTime && isIOS()) clockBtns.push('<button class="btn" data-act="ios">Also ring on locked iPhone</button>');
  if (!b.openTime && isWindows()) clockBtns.push('<button class="btn btn-ghost" data-act="winclock">Open Windows Clock</button>');
  return `
    <div class="clock" id="clock">--:--</div>
    <div class="phase-label" id="phase-label">${b.openTime ? 'Open time' : 'until reflection'}</div>
    ${b.openTime ? '' : '<div class="progress"><div id="bar" style="width:0%"></div></div>'}
    <div class="run-actions">
      ${b.openTime ? '<button class="btn btn-primary btn-big" data-act="finishopen">Finish subtask</button>' : ''}
      <div class="row">
        <button class="btn" data-act="break">Take a break</button>
        <button class="btn" data-act="skip">Skip</button>
      </div>
      ${clockBtns.join('')}
      <button class="btn btn-ghost" data-act="end">End session</button>
    </div>
  `;
}

function alarmHtml() {
  return `
    <div class="clock">Time’s up</div>
    <p class="muted">Still in the middle of it? Keep going and the extra time is logged.</p>
    <div class="run-actions">
      <button class="btn btn-primary btn-big" data-act="overspill">Keep going (overspill)</button>
      <button class="btn btn-big" data-act="reflect">Reflect now</button>
    </div>
  `;
}

function overspillHtml() {
  return `
    <div class="clock over" id="clock">+00:00</div>
    <div class="phase-label">overspill</div>
    <div class="run-actions">
      <button class="btn btn-primary btn-big" data-act="reflect">Stop and reflect</button>
      <button class="btn" data-act="break">Take a break</button>
    </div>
  `;
}

function breakHtml() {
  return `
    <div class="phase-label" style="margin-top:20px">On a break</div>
    <div class="clock" id="breakclock">00:00</div>
    <p class="muted small">Breaks are logged on their own and don’t eat into this block.</p>
    <div class="run-actions">
      <button class="btn btn-primary btn-big" data-act="endbreak">End break</button>
    </div>
  `;
}

function doneHtml(s) {
  const done = s.blocks.filter((b) => b.status === 'done' && b.kind !== 'category-reflection').length;
  const skipped = s.blocks.filter((b) => b.status === 'skipped').length;
  const mins = s.blocks.reduce((t, b) => t + blockMinutes(b), 0);
  const breaks = s.breaks.reduce((t, b) => t + b.ms, 0) / 60000;
  return `
    <div class="run-screen">
      <h1>Session complete</h1>
      <div class="motivation">${esc(motivation)}</div>
      <div class="kpis">
        <div class="stat"><div class="v">${formatMinutes(mins)}</div><div class="k">Time logged</div></div>
        <div class="stat"><div class="v">${formatMinutes(breaks)}</div><div class="k">Breaks</div></div>
        <div class="stat"><div class="v">${done}</div><div class="k">Blocks done</div></div>
        <div class="stat"><div class="v">${skipped}</div><div class="k">Skipped</div></div>
      </div>
      <div class="run-actions">
        <button class="btn btn-primary btn-big" data-act="finish">Finish</button>
      </div>
    </div>
  `;
}

function queueHtml(s) {
  if (s.runtime.phase === 'done') return '';
  return `
    <div class="queue">
      <h3>This session</h3>
      ${s.blocks.map((b, i) => {
        const cls = i === s.runtime.index ? 'current' : b.status === 'done' || b.status === 'skipped' ? 'done' : '';
        const name = b.kind === 'subtask' ? `${b.categoryName} · ${b.subcategoryName}` : b.kind === 'category-reflection' ? `${b.categoryName} · reflection` : b.categoryName;
        const time = b.kind === 'category-reflection' ? '' : b.openTime ? 'open' : formatMinutes(b.plannedMinutes);
        return `<div class="queue-item ${cls}"><span>${esc(name)}</span><span>${b.status === 'skipped' ? 'skipped' : time}</span></div>`;
      }).join('')}
    </div>
  `;
}

function updateClock() {
  const s = session();
  if (!s) return;
  const rt = s.runtime;
  const b = S.currentBlock(s);
  if (rt.onBreak) {
    const el = root.querySelector('#breakclock');
    if (el) el.textContent = formatClock(Date.now() - rt.onBreak.startedAt);
    return;
  }
  const el = root.querySelector('#clock');
  if (!el || !b) return;
  const spent = elapsedMs(rt);
  if (rt.phase === 'overspill') { el.textContent = `+${formatClock(spent)}`; return; }
  if (rt.phase !== 'work') return;
  if (b.openTime) {
    el.textContent = formatClock(spent);
    el.classList.toggle('over', !!b.targetMinutes && spent > b.targetMinutes * 60000);
    return;
  }
  const target = S.workTargetMs(b);
  el.textContent = formatClock(target - spent);
  const bar = root.querySelector('#bar');
  if (bar) bar.style.width = `${Math.min(100, (spent / target) * 100)}%`;
}

// ---------------------------------------------------------------------------

function beginCountdown() {
  alarm.unlockAudio();
  keepAwake();
  const s = session();
  const b = S.currentBlock(s);
  if (b.kind === 'category-reflection') { startNow(); return; }
  root.innerHTML = `<div class="run-screen">${headerHtml(b)}<div class="motivation">${esc(motivation)}</div><div class="countdown" id="cd"></div></div>`;
  const steps = ['3', '2', '1', 'Lock in'];
  let i = 0;
  const step = () => {
    const cd = root.querySelector('#cd');
    if (!cd) return;
    if (i < steps.length) {
      cd.textContent = steps[i];
      cd.style.fontSize = i === 3 ? '56px' : '';
      i += 1;
      countdownTimer = setTimeout(step, i === 4 ? 700 : 1000);
    } else {
      startNow();
    }
  };
  countdownTimer = setTimeout(step, 1800); // a moment to read the line first
}

function startNow() {
  mutate((s) => S.startBlock(s, store.data.settings.reflectionRules));
  if (!stopTicker) stopTicker = createTicker(tick);
  draw();
}

function onClick(e) {
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (!act) return;
  const s = session();
  alarm.unlockAudio();
  switch (act) {
    case 'home': go('home'); break;
    case 'go': beginCountdown(); break;
    case 'break': mutate(S.startBreak); draw(); break;
    case 'endbreak': mutate(S.endBreak); draw(); break;
    case 'overspill': alarm.cancel(); mutate(S.startOverspill); draw(); break;
    case 'reflect': alarm.cancel(); mutate(S.goToReflect); go('reflect'); break;
    case 'finishopen': mutate(S.finishOpen); draw(); break;
    case 'skip':
      if (confirm('Skip this? The time so far is logged as skipped.')) { alarm.cancel(); mutate(S.skipBlock); draw(); }
      break;
    case 'end':
      if (confirm('End the session now? Anything not done is logged as skipped.')) {
        alarm.cancel();
        mutate(S.endSession);
        store.update((d) => { d.activeSessionId = null; });
        release();
        go('home');
      }
      break;
    case 'finish':
      mutate(S.finishSession);
      store.update((d) => { d.activeSessionId = null; });
      release();
      go('home');
      break;
    case 'ios': {
      const b = S.currentBlock(s);
      startClockTimer((S.workTargetMs(b) - elapsedMs(s.runtime)) / 60000);
      break;
    }
    case 'winclock': openWindowsClock(); break;
    default: break;
  }
}
