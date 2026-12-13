// Hash router (#/home, #/plan, #/run, #/reflect, #/history, #/recall, #/settings, #/extra, #/log).
// Hash routing works on GitHub Pages without any server config.
import * as home from '../views/home.js';
import * as plan from '../views/plan.js';
import * as run from '../views/run.js';
import * as reflect from '../views/reflect.js';
import * as history from '../views/history.js';
import * as recall from '../views/recall.js';
import * as settings from '../views/settings.js';
import * as extra from '../views/extra.js';
import * as log from '../views/log.js';

const ROUTES = { home, plan, run, reflect, history, recall, settings, extra, log };
const FOCUS_ROUTES = new Set(['run', 'reflect']); // hide the tab bar while a session runs

let rootEl = null;
let current = null;

function parse() {
  const hash = location.hash.replace(/^#\/?/, '');
  const [name, query] = hash.split('?');
  return {
    name: ROUTES[name] ? name : 'home',
    params: Object.fromEntries(new URLSearchParams(query || '')),
  };
}

function render() {
  if (current?.destroy) current.destroy();
  const { name, params } = parse();
  current = ROUTES[name];
  // A fresh container per screen, so each view's event listeners are dropped when you leave it.
  rootEl.innerHTML = '';
  const view = document.createElement('div');
  rootEl.appendChild(view);
  window.scrollTo(0, 0);
  document.body.classList.toggle('focus', FOCUS_ROUTES.has(name));
  document.querySelectorAll('#tabbar a').forEach((a) => {
    a.classList.toggle('active', a.dataset.tab === name || (['plan', 'extra', 'log'].includes(name) && a.dataset.tab === 'home'));
  });
  current.render(view, params);
}

export function initRouter(root) {
  rootEl = root;
  window.addEventListener('hashchange', render);
  render();
}

export function go(name, params = {}) {
  const q = new URLSearchParams(params).toString();
  const target = `#/${name}${q ? `?${q}` : ''}`;
  if (location.hash === target) render();
  else location.hash = target;
}

export function currentRoute() {
  return parse().name;
}

export function refresh() {
  render();
}
