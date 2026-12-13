// Settings: category ratios, add/delete categories, the knowledge question per category, each category's
// own reflection questions and saved sub-categories, reflection times, rating metrics, and a backup.
// Every change saves straight away.
import { store, freshData } from '../core/store.js';
import { esc, toast, uid, dayKey } from '../core/ui.js';
import { EXTRA_CATEGORY_ID } from '../core/defaults.js';
import { signIn, signOut, isConnected, isReady, signInError } from '../sync/google-auth.js';
import { testBridge, bridgeConfig } from '../sync/github-bridge.js';
import { bridgeStatus } from '../sync/sync.js';
import { syncNow, status as syncStatus, statusState } from '../sync/sync.js';
import { docUrl, forgetFiles } from '../sync/docs-store.js';

let root = null;

export function render(el) {
  root = el;
  draw();
  root.addEventListener('change', onChange);
  root.addEventListener('click', onClick);
}

function draw() {
  const st = store.data.settings;
  const cats = store.categories();
  const ratioTotal = cats.reduce((t, c) => t + (Number(c.ratio) || 0), 0) || 1;

  root.innerHTML = `
    <h1>Settings</h1>

    <h2>Categories and ratios</h2>
    <p class="muted small">Ratios are relative weights. They don’t need to add up to 100.</p>
    ${cats.map((c) => {
      const subs = st.subcategories.filter((s) => s.categoryId === c.id);
      return `
      <div class="card set-cat" data-cat="${esc(c.id)}">
        <div class="row">
          <input data-f="name" value="${esc(c.name)}" aria-label="Category name" />
          <input data-f="ratio" type="number" min="0" inputmode="numeric" value="${esc(c.ratio)}" style="width:84px" aria-label="Ratio" />
        </div>
        <div class="muted small" style="margin-top:4px">${Math.round(((Number(c.ratio) || 0) / ratioTotal) * 100)}% of your time</div>
        <label class="check"><input type="checkbox" data-f="knowledge" ${c.knowledgeQuestion ? 'checked' : ''} /> Ask what knowledge I gained (with photo upload)</label>

        <div class="q" style="margin-top:10px">Extra reflection questions</div>
        ${(c.questions || []).map((q, i) => `
          <div class="q-item">
            <input data-f="question" data-i="${i}" value="${esc(q)}" />
            <button class="icon-btn x-btn" data-rmq="${i}" aria-label="Remove question">✕</button>
          </div>`).join('') || '<div class="muted small">None yet.</div>'}
        <div class="q-item">
          <input data-new="question" placeholder="Add a question for ${esc(c.name)}" />
          <button class="btn" data-addq>Add</button>
        </div>

        <div class="q" style="margin-top:12px">Saved sub-categories</div>
        ${subs.map((s) => `
          <div class="q-item">
            <input data-f="subname" data-sub="${esc(s.id)}" value="${esc(s.name)}" />
            <button class="icon-btn x-btn" data-rmsub="${esc(s.id)}" aria-label="Delete sub-category">✕</button>
          </div>`).join('') || '<div class="muted small">Created when you add a subtask.</div>'}

        <button class="btn btn-danger btn-block" data-delcat style="margin-top:14px">Delete ${esc(c.name)}</button>
      </div>`;
    }).join('')}

    <div class="card" data-extra>
      <h3>Extras</h3>
      <p class="muted small">Logged from “Add something extra” on the home screen. Not planned or timed, and not part of your ratios.</p>
      ${st.subcategories.filter((s) => s.categoryId === EXTRA_CATEGORY_ID).map((s) => `
        <div class="q-item">
          <input data-f="subname" data-sub="${esc(s.id)}" value="${esc(s.name)}" />
          <button class="icon-btn x-btn" data-rmsub="${esc(s.id)}" aria-label="Delete sub-category">✕</button>
        </div>`).join('') || '<div class="muted small">Sub-categories appear here once you add an extra.</div>'}
    </div>

    <div class="card">
      <h3>Add a category</h3>
      <div class="row">
        <input id="newcat-name" placeholder="e.g. Health" />
        <input id="newcat-ratio" type="number" min="0" inputmode="numeric" placeholder="Ratio" style="width:84px" />
      </div>
      <label class="check"><input type="checkbox" id="newcat-know" checked /> Ask what knowledge I gained</label>
      <button class="btn btn-primary btn-block" data-act="addcat">Add category</button>
    </div>

    <h2>Reflection time</h2>
    <p class="muted small">Taken out of the end of each timed block. The longest rule that fits is used.</p>
    <div class="card">
      <div class="rule-row muted small"><span></span><span>Block from</span><span>Reflect</span></div>
      ${[...st.reflectionRules].map((r, i) => ({ ...r, i })).sort((a, b) => b.minBlockMinutes - a.minBlockMinutes).map((r) => `
        <div class="rule-row">
          <span>Blocks of ${r.minBlockMinutes}m+</span>
          <input type="number" min="0" data-rule="${r.i}" data-k="minBlockMinutes" value="${r.minBlockMinutes}" aria-label="Minimum block minutes" />
          <input type="number" min="0" data-rule="${r.i}" data-k="reflectMinutes" value="${r.reflectMinutes}" aria-label="Reflection minutes" />
        </div>`).join('')}
      <div class="row" style="margin-top:10px">
        <button class="btn" data-act="addrule">Add a rule</button>
        ${st.reflectionRules.length > 1 ? '<button class="btn btn-ghost" data-act="rmrule">Remove the shortest</button>' : ''}
      </div>
    </div>

    <h2>Ratings</h2>
    <p class="muted small">Each is rated: As intended · Below intended but acceptable · Low but understandable · Poor and unacceptable.</p>
    <div class="card">
      ${st.ratingMetrics.map((m, i) => `
        <div class="q-item">
          <input data-metric="${i}" value="${esc(m)}" />
          <button class="icon-btn x-btn" data-rmmetric="${i}" aria-label="Remove rating">✕</button>
        </div>`).join('')}
      <div class="q-item">
        <input id="newmetric" placeholder="e.g. Energy" />
        <button class="btn" data-act="addmetric">Add</button>
      </div>
    </div>

    <h2>Google (personal account)</h2>
    <div class="card stack">${googleHtml()}</div>

    <h2>Nightly questions (private GitHub repo)</h2>
    <div class="card stack">${bridgeHtml()}</div>

    <h2>Your data</h2>
    <div class="card stack">
      <button class="btn btn-block" data-act="export">Download a backup</button>
      <label class="btn btn-block">Restore from a backup<input type="file" accept="application/json" id="import" hidden /></label>
      <button class="btn btn-ghost btn-block" data-act="resetsettings">Reset settings to defaults</button>
    </div>
  `;
}

function googleHtml() {
  if (!isConnected()) {
    return `
      <p>Connect your <strong>personal</strong> Google account to back up everything and sync between your phone and laptop.
      The app can only see the files it creates there.</p>
      <button class="btn btn-primary btn-block" data-act="gconnect" ${isReady() ? '' : 'disabled'}>Connect Google</button>
      ${isReady() ? '' : '<p class="muted small">Google sign-in couldn’t load. Check your connection.</p>'}`;
  }
  const files = JSON.parse(localStorage.getItem('pdt.google.files') || 'null');
  const st = statusState();
  return `
    <p><strong>${esc(syncStatus())}</strong></p>
    ${st.state === 'error' ? `<p class="muted small">${esc(st.lastError)}</p>` : ''}
    ${st.state === 'reconnect' ? '<button class="btn btn-primary btn-block" data-act="gconnect">Reconnect Google</button>' : '<button class="btn btn-block" data-act="gsync">Sync now</button>'}
    ${files ? `
      <a class="btn btn-ghost btn-block" href="${docUrl(files.journal)}" target="_blank" rel="noopener">Open the Journal Doc</a>
      <a class="btn btn-ghost btn-block" href="${docUrl(files.data)}" target="_blank" rel="noopener">Open the Data Doc</a>` : ''}
    <button class="btn btn-ghost btn-block" data-act="gdisconnect">Disconnect Google on this device</button>`;
}

function bridgeHtml() {
  const b = store.data.settings.recallBridge || {};
  const err = bridgeStatus();
  return `
    <p class="muted small">Your reflections and note photos are copied to a private GitHub repo. Claude reads them there at 2am and writes your recall questions back. Set this up once; your other device gets it through Google sync.</p>
    <label>Private repo (owner/name)</label>
    <input id="bridge-repo" placeholder="neilgadgil26-lgtm/lockin-data" value="${esc(b.repo || '')}" autocomplete="off" />
    <label>GitHub token for that repo only</label>
    <input id="bridge-token" type="password" placeholder="github_pat_…" value="${esc(b.token || '')}" autocomplete="off" />
    <button class="btn btn-primary btn-block" data-act="savebridge">Save and test</button>
    ${bridgeConfig() ? `<p class="small">${err ? `Problem: ${esc(err)}` : 'Connected. New reflections are copied on each sync.'}</p>` : ''}`;
}

function catOf(el) {
  const id = el.closest('[data-cat]')?.dataset.cat;
  return id ? store.category(id) : null;
}

function onChange(e) {
  const el = e.target;
  const c = catOf(el);
  if (el.id === 'import') { importBackup(el.files[0]); return; }

  if (el.dataset.f === 'subname' && el.closest('[data-extra]')) {
    const s = store.data.settings.subcategories.find((x) => x.id === el.dataset.sub);
    if (s && el.value.trim()) store.update(() => { s.name = el.value.trim(); });
    toast('Saved');
    return;
  }
  if (c && el.dataset.f) {
    store.update(() => {
      const cat = store.category(c.id);
      if (el.dataset.f === 'name') cat.name = el.value.trim() || cat.name;
      if (el.dataset.f === 'ratio') cat.ratio = Math.max(0, Number(el.value) || 0);
      if (el.dataset.f === 'knowledge') cat.knowledgeQuestion = el.checked;
      if (el.dataset.f === 'question') {
        const v = el.value.trim();
        if (v) cat.questions[+el.dataset.i] = v; else cat.questions.splice(+el.dataset.i, 1);
      }
      if (el.dataset.f === 'subname') {
        const s = store.data.settings.subcategories.find((x) => x.id === el.dataset.sub);
        if (s && el.value.trim()) s.name = el.value.trim();
      }
    });
    if (['ratio', 'question'].includes(el.dataset.f)) draw();
    toast('Saved');
    return;
  }
  if (el.dataset.rule !== undefined) {
    store.update((d) => {
      d.settings.reflectionRules[+el.dataset.rule][el.dataset.k] = Math.max(0, Number(el.value) || 0);
    });
    draw();
    toast('Saved');
    return;
  }
  if (el.dataset.metric !== undefined) {
    const v = el.value.trim();
    store.update((d) => {
      if (v) d.settings.ratingMetrics[+el.dataset.metric] = v;
      else d.settings.ratingMetrics.splice(+el.dataset.metric, 1);
    });
    draw();
    toast('Saved');
  }
}

function onClick(e) {
  const t = e.target.closest('button');
  if (!t) return;
  const c = catOf(t);

  if (c && t.hasAttribute('data-addq')) {
    const input = t.parentElement.querySelector('[data-new=question]');
    const v = input.value.trim();
    if (!v) return;
    store.update(() => { store.category(c.id).questions.push(v); });
    draw();
    return;
  }
  if (c && t.dataset.rmq !== undefined) {
    store.update(() => { store.category(c.id).questions.splice(+t.dataset.rmq, 1); });
    draw();
    return;
  }
  if ((c || t.closest('[data-extra]')) && t.dataset.rmsub) {
    if (!confirm('Delete this sub-category? Past history keeps its name.')) return;
    store.update((d) => { d.settings.subcategories = d.settings.subcategories.filter((s) => s.id !== t.dataset.rmsub); });
    draw();
    return;
  }
  if (c && t.hasAttribute('data-delcat')) {
    if (!confirm(`Delete ${c.name}? Past history keeps it, but it won’t be planned any more.`)) return;
    store.update((d) => {
      d.settings.categories = d.settings.categories.filter((x) => x.id !== c.id);
      d.settings.subcategories = d.settings.subcategories.filter((s) => s.categoryId !== c.id);
    });
    draw();
    return;
  }
  if (t.dataset.rmmetric !== undefined) {
    store.update((d) => { d.settings.ratingMetrics.splice(+t.dataset.rmmetric, 1); });
    draw();
    return;
  }

  switch (t.dataset.act) {
    case 'gconnect':
      signIn()
        .then(() => { toast('Google connected'); return syncNow(); })
        .then(draw)
        .catch((e) => toast(signInError(e), 4000));
      return;
    case 'gsync': syncNow().then(draw); toast('Syncing…'); return;
    case 'savebridge': {
      const repo = root.querySelector('#bridge-repo').value.trim().replace(/^https:\/\/github\.com\//, '').replace(/\/$/, '');
      const token = root.querySelector('#bridge-token').value.trim();
      if (!repo || !token) { toast('Fill in both the repo and the token'); return; }
      store.update((d) => { d.settings.recallBridge = { repo, token }; });
      testBridge()
        .then((name) => { toast(`Connected to ${name}`); return syncNow(); })
        .catch((e) => toast(e.message, 5000))
        .then(draw);
      return;
    }
    case 'gdisconnect':
      if (!confirm('Disconnect Google on this device? Your data stays in Google and on this device.')) return;
      signOut();
      forgetFiles();
      draw();
      return;
    case 'addcat': {
      const name = root.querySelector('#newcat-name').value.trim();
      const ratio = Number(root.querySelector('#newcat-ratio').value) || 0;
      if (!name) { toast('Give it a name'); return; }
      store.update((d) => {
        const order = Math.max(-1, ...d.settings.categories.map((x) => x.order)) + 1;
        d.settings.categories.push({
          id: uid(), name, ratio, knowledgeQuestion: root.querySelector('#newcat-know').checked, questions: [], order,
        });
      });
      draw();
      toast(`${name} added`);
      break;
    }
    case 'addrule':
      store.update((d) => { d.settings.reflectionRules.push({ minBlockMinutes: 60, reflectMinutes: 8 }); });
      draw();
      break;
    case 'rmrule':
      store.update((d) => {
        const rules = d.settings.reflectionRules;
        const minIdx = rules.reduce((m, r, i) => (r.minBlockMinutes < rules[m].minBlockMinutes ? i : m), 0);
        rules.splice(minIdx, 1);
      });
      draw();
      break;
    case 'addmetric': {
      const v = root.querySelector('#newmetric').value.trim();
      if (!v) return;
      store.update((d) => { d.settings.ratingMetrics.push(v); });
      draw();
      break;
    }
    case 'export': exportBackup(); break;
    case 'resetsettings':
      if (!confirm('Reset categories, ratios, questions, reflection times and ratings to the defaults? Your history is kept.')) return;
      store.update((d) => { d.settings = { ...freshData().settings, recallBridge: d.settings.recallBridge }; });
      draw();
      break;
    default: break;
  }
}

function exportBackup() {
  const blob = new Blob([JSON.stringify(store.data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `lock-in-backup-${dayKey()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function importBackup(file) {
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!data.settings || !Array.isArray(data.sessions)) throw new Error('bad file');
    if (!confirm('Replace everything on this device with this backup?')) return;
    store.replaceAll(data);
    draw();
    toast('Backup restored');
  } catch {
    toast('That isn’t a backup file from this app');
  }
}
