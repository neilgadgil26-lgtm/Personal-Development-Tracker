// History: time per day vs the 10h guideline, time split vs target ratios, most neglected category,
// ratings, sub-category shares (of its category and of total), breaks, overspill and skips,
// and a log of past reflections, where a block's logged time can be corrected afterwards.
import { store } from '../core/store.js';
import { esc, formatMinutes, toast, parseMinutes } from '../core/ui.js';
import { setBlockTotal } from '../logic/session.js';
import { RATING_LEVELS } from '../core/defaults.js';
import { CONFIG } from '../core/config.js';
import * as St from '../logic/stats.js';

const RANGES = [
  { key: '7', label: '7 days', days: 7 },
  { key: '30', label: '30 days', days: 30 },
  { key: 'all', label: 'All time', days: null },
];
let range = '7';
let root = null;

export function render(el) {
  root = el;
  draw();
  root.addEventListener('click', onClick);
}

function draw() {
  const r = RANGES.find((x) => x.key === range);
  const all = store.data.sessions;
  const inRange = St.sessionsInRange(all, r.days);
  const sessions = inRange.filter((s) => s.type !== 'extra');
  const extras = inRange.filter((s) => s.type === 'extra');
  const cats = store.categories();
  const t = St.totals(sessions);
  const split = St.timeSplitVsTarget(sessions, cats);
  const neglected = St.mostNeglected(split);
  const subs = St.subcategoryShare(sessions);
  const ratings = St.ratingSummary(sessions, store.data.settings.ratingMetrics);
  const perDay = St.minutesPerDay(all.filter((s) => s.type !== 'extra'), r.days || 30);
  const extraSubs = St.subcategoryShare(extras);
  const extraTotal = St.totals(extras).minutes;

  root.innerHTML = `
    <h1>History</h1>
    <div class="seg" role="tablist">
      ${RANGES.map((x) => `<button class="${x.key === range ? 'on' : ''}" data-range="${x.key}">${x.label}</button>`).join('')}
    </div>

    ${!all.length ? '<div class="empty">No sessions yet. Your history appears here after your first one.</div>' : `
    <div class="kpis" style="margin-top:14px">
      <div class="stat"><div class="v">${formatMinutes(t.minutes)}</div><div class="k">Total time</div></div>
      <div class="stat"><div class="v">${formatMinutes(t.perActiveDay)}</div><div class="k">Per active day (10h guideline)</div></div>
      <div class="stat"><div class="v">${formatMinutes(t.breakMinutes)}</div><div class="k">Breaks</div></div>
      <div class="stat"><div class="v">${formatMinutes(t.overspillMinutes)}</div><div class="k">Overspill (${t.overspilled} blocks)</div></div>
      <div class="stat"><div class="v">${t.sessions}</div><div class="k">Sessions</div></div>
      <div class="stat"><div class="v">${t.skipped}</div><div class="k">Blocks skipped</div></div>
    </div>

    <h2>Time per day</h2>
    <div class="card">${dayChart(perDay)}</div>

    <h2>Split vs your ratios</h2>
    <div class="card">
      ${split.rows.map((row) => `
        <div class="bar-row">
          <div class="lbl"><span>${esc(row.name)}</span><span>${Math.round(row.actualPct)}% <span class="muted">· target ${Math.round(row.targetPct)}%</span></span></div>
          <div class="bar-track" title="${esc(row.name)}: ${formatMinutes(row.minutes)}">
            <div class="bar-fill" style="width:${Math.min(100, row.actualPct)}%"></div>
            ${row.targetPct ? `<div class="bar-target" style="left:${Math.min(100, row.targetPct)}%"></div>` : ''}
          </div>
        </div>`).join('')}
      <p class="muted small">Bar = your share of time. Line = your target share.</p>
    </div>

    ${neglected ? `
    <h2>Most neglected</h2>
    <div class="card">
      <h3>${esc(neglected.name)}</h3>
      <p>${Math.round(neglected.actualPct)}% of your time against a ${Math.round(neglected.targetPct)}% target
        (${formatMinutes(neglected.minutes)} logged).</p>
      ${neglectRatings(neglected.id, sessions)}
    </div>` : ''}

    <h2>Ratings</h2>
    <div class="card">${ratingsTable(ratings)}</div>

    <h2>Sub-categories</h2>
    <div class="card">
      ${subs.length ? `
        <table class="tbl">
          <thead><tr><th>Sub-category</th><th class="num">Time</th><th class="num">% of cat.</th><th class="num">% of all</th></tr></thead>
          <tbody>
            ${subs.map((s) => `
              <tr>
                <td>${esc(s.name)}<div class="muted small">${esc(s.categoryName)}</div></td>
                <td class="num">${formatMinutes(s.minutes)}</td>
                <td class="num">${Math.round(s.pctOfCategory)}%</td>
                <td class="num">${Math.round(s.pctOfTotal)}%</td>
              </tr>`).join('')}
          </tbody>
        </table>` : '<p class="muted">No subtasks logged in this period.</p>'}
    </div>

    <h2>Extras</h2>
    <div class="card">
      ${extras.length ? `
        <p><strong>${formatMinutes(extraTotal)}</strong> <span class="muted">across ${extras.length} extra${extras.length === 1 ? '' : 's'}, not counted in the totals above</span></p>
        <table class="tbl">
          <thead><tr><th>Sub-category</th><th class="num">Time</th><th class="num">% of extras</th></tr></thead>
          <tbody>
            ${extraSubs.map((s) => `<tr><td>${esc(s.name)}</td><td class="num">${formatMinutes(s.minutes)}</td><td class="num">${Math.round(s.pctOfCategory)}%</td></tr>`).join('')}
          </tbody>
        </table>` : '<p class="muted">Nothing extra logged in this period. Add one from the home screen.</p>'}
    </div>

    <h2>Reflections and logged time</h2>
    <p class="muted small">Open one to read it, or to change its time, e.g. if a timer was left running.</p>
    <div class="card">${reflectionLog(inRange)}</div>
    `}
  `;
}

function dayChart(perDay) {
  const guide = CONFIG.DAILY_GUIDELINE_MINUTES;
  const max = Math.max(guide * 1.1, ...perDay.map((d) => d.minutes));
  const labelEvery = perDay.length > 10 ? 5 : 1;
  return `
    <div class="day-chart">
      <div class="guide" style="bottom:${(guide / max) * 100}%"><span class="guide-lbl">10h</span></div>
      ${perDay.map((d) => `
        <div class="col" data-day="${d.day}" data-min="${Math.round(d.minutes)}">
          <div class="colbar" style="height:${Math.max(d.minutes ? 2 : 0, (d.minutes / max) * 100)}%"></div>
        </div>`).join('')}
    </div>
    <div class="day-labels">
      ${perDay.map((d, i) => `<span>${i % labelEvery === 0 || i === perDay.length - 1 ? dayLabel(d.day, perDay.length) : ''}</span>`).join('')}
    </div>
    <p class="muted small">Dashed line = 10h guideline. Tap a day for its total.</p>
  `;
}

function dayLabel(key, n) {
  const d = new Date(`${key}T12:00:00`);
  return n <= 7 ? d.toLocaleDateString('en-GB', { weekday: 'short' }) : `${d.getDate()}/${d.getMonth() + 1}`;
}

function ratingsTable(ratings) {
  const metrics = Object.keys(ratings).filter((m) => ratings[m].count);
  if (!metrics.length) return '<p class="muted">No ratings in this period.</p>';
  return metrics.map((m) => `
    <div class="q" style="margin:10px 0 6px">${esc(m)} <span class="muted small">(${ratings[m].count} rated)</span></div>
    <div class="rating-grid">
      ${ratings[m].levels.map((n, i) => `
        <div class="rating-cell lvl-${i}"><span>${esc(RATING_LEVELS[i])}</span><strong>${Math.round((n / ratings[m].count) * 100)}%</strong></div>`).join('')}
    </div>`).join('');
}

function neglectRatings(categoryId, sessions) {
  const r = St.ratingSummary(sessions, store.data.settings.ratingMetrics, categoryId);
  const lines = Object.entries(r).filter(([, v]) => v.count).map(([m, v]) => {
    const top = v.levels.indexOf(Math.max(...v.levels));
    return `${esc(m)}: mostly “${esc(RATING_LEVELS[top])}”`;
  });
  return lines.length ? `<p class="muted small">${lines.join(' · ')}</p>` : '';
}

function reflectionLog(sessions) {
  // Newest day first; a session logged afterwards sits on the day it happened.
  const list = [...sessions].sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || '').localeCompare(a.createdAt || ''));
  // Finished blocks only: reflected ones, and skipped ones that still logged some time.
  const items = list.flatMap((s) => s.blocks
    .filter((b) => (b.status === 'done' && b.reflection) || (b.status === 'skipped' && St.blockMinutes(b) > 0))
    .map((b) => ({ s, b })));
  if (!items.length) return '<p class="muted">No reflections in this period.</p>';
  return items.map(({ s, b }) => {
    const name = b.kind === 'subtask' ? `${b.categoryName} · ${b.subcategoryName}`
      : b.kind === 'category-reflection' ? `${b.categoryName} · reflection` : b.categoryName;
    const mins = St.blockMinutes(b);
    const corrected = b.originalMs != null && Math.round(b.originalMs / 60000) !== Math.round(mins)
      ? ` · corrected from ${formatMinutes(b.originalMs / 60000)}` : '';
    const date = new Date(`${s.date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
    return `
      <details class="log">
        <summary>${esc(date)} · ${esc(name)} <span class="muted">${formatMinutes(mins)}${s.retro ? ' · logged afterwards' : ''}${b.status === 'skipped' ? ' · skipped' : ''}${esc(corrected)}</span></summary>
        <div class="time-fix">
          <label class="small" for="fix-${esc(b.id)}">Time logged</label>
          <input id="fix-${esc(b.id)}" class="time-input mini" data-fixtime="${esc(b.id)}" data-session="${esc(s.id)}" value="${esc(formatMinutes(mins))}" />
          <button class="btn btn-mini" data-savetime="${esc(b.id)}">Save</button>
        </div>
        ${b.description ? `<p class="muted small">${esc(b.description)}</p>` : ''}
        ${(b.reflection?.answers || []).filter((a) => a.answer).map((a) => `
          <div class="small"><strong>${esc(a.question)}</strong></div>
          <div class="answer">${esc(a.answer)}</div>`).join('')}
        ${b.reflection?.photos?.length ? `<p class="muted small">${b.reflection.photos.length} photo(s) of notes</p>` : ''}
        ${Object.keys(b.reflection?.ratings || {}).length ? `<p class="muted small">${Object.entries(b.reflection.ratings).map(([m, l]) => `${esc(m)}: ${esc(l)}`).join(' · ')}</p>` : ''}
      </details>`;
  }).join('');
}

function saveTime(blockId) {
  const input = root.querySelector(`[data-fixtime="${CSS.escape(blockId)}"]`);
  const raw = input.value.trim();
  const mins = /^0+\s*m?$/i.test(raw) ? 0 : parseMinutes(raw);
  if (mins == null) { toast('Enter a time like 45, 1h 10m or 0'); return; }
  const sessionId = input.dataset.session;
  let changed = false;
  store.update((d) => {
    const s = d.sessions.find((x) => x.id === sessionId);
    changed = s ? setBlockTotal(s, blockId, mins) : false;
  });
  toast(changed ? `Time changed to ${formatMinutes(mins)}` : 'That’s the time already logged');
  draw();
  root.querySelector(`[data-fixtime="${CSS.escape(blockId)}"]`)?.closest('details')?.setAttribute('open', '');
}

function onClick(e) {
  const save = e.target.closest('[data-savetime]');
  if (save) { saveTime(save.dataset.savetime); return; }
  const btn = e.target.closest('[data-range]');
  if (btn) { range = btn.dataset.range; draw(); return; }
  const col = e.target.closest('.col[data-day]');
  if (col) {
    const d = new Date(`${col.dataset.day}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
    toast(`${d}: ${formatMinutes(+col.dataset.min)}`);
  }
}
