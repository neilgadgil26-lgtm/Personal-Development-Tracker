// Hash router (#/home, #/plan, #/run, #/reflect, #/history, #/recall, #/settings).
// Hash routing works on GitHub Pages without any server config.
import * as home from '../views/home.js';
import * as plan from '../views/plan.js';
import * as run from '../views/run.js';
import * as reflect from '../views/reflect.js';
import * as history from '../views/history.js';
import * as recall from '../views/recall.js';
import * as settings from '../views/settings.js';

const ROUTES = { home, plan, run, reflect, history, recall, settings };

export function initRouter(root) {
  // TODO: listen to hashchange, call ROUTES[name].render(root, params), default to home
}

export function go(name, params = {}) {
  // TODO: update location.hash
}
