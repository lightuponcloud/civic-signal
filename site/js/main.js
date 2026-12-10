// App shell: hash router, data loading with honest loading/error states, focus management.
// Plain ES modules; no build step. All URLs are relative, so any GitHub Pages base path works.
import { h, clear, $ } from './ui/dom.js';
import { loadStore, nowDate } from './ui/data.js';
import { stateBox, snapshotStrip, kindBadge } from './ui/components.js';

// [path, label, loader, needsReviewedStore]. Pages with needsReviewedStore=false load their own data (the live KPI layer) or none.
const ROUTES = [
  ['/', 'Overview', () => import('./ui/pages/home.js'), false],
  ['/trends', 'World behaviour', () => import('./ui/pages/trends.js'), false],
  ['/organizations', 'Organizations', () => import('./ui/pages/organizations.js'), false],
  ['/accountability', 'Accountability', () => import('./ui/pages/accountability.js'), true],
  ['/agreements', 'Agreements & Coverage', () => import('./ui/pages/agreements.js'), true],
  ['/patterns', 'Strategic Patterns', () => import('./ui/pages/patterns.js'), true],
  ['/forecasts', 'Forecasts & Watch', () => import('./ui/pages/forecasts.js'), true],
  ['/knowledge', 'Knowledge Tree', () => import('./ui/pages/knowledge.js'), true],
  ['/game-lab', 'Game Lab (simulation)', () => import('./game/ui.js'), false],
  ['/sources', 'Sources & Coverage', () => import('./ui/pages/sources.js'), true],
  ['/method', 'Method & limits', () => import('./ui/pages/method.js'), false],
];

let storePromise = null;
const getStore = () => (storePromise ??= loadStore());

function buildNav(current) {
  const nav = $('#site-nav');
  clear(nav);
  nav.append(h('ul', null, ROUTES.map(([path, label]) => h('li', { class: path === '/game-lab' ? 'nav-sim' : '' },
    h('a', { href: `#${path}`, 'aria-current': path === current ? 'page' : false }, path === '/game-lab' ? h('span', { 'aria-hidden': 'true' }, '\u25B2 ') : null, label)))));
}

export function parseHash(hash = location.hash) {
  const raw = hash.replace(/^#/, '') || '/';
  const [path, query = ''] = raw.split('?');
  return { path, params: Object.fromEntries(new URLSearchParams(query)) };
}

export async function route() {
  const { path: wanted, params } = parseHash();
  const found = ROUTES.find(([p]) => p === wanted) ?? ROUTES[0];
  const [path, label, loader, needsData] = found;
  const main = $('#app');
  buildNav(path);
  document.title = path === '/' ? 'Civic Signal: is the world learning to cooperate?' : `${label} - Civic Signal`;
  clear(main);
  main.setAttribute('aria-busy', 'true');
  main.append(stateBox('loading', 'Loading...', 'Fetching the published static data.'));
  try {
    const mod = await loader();
    let store = null;
    if (needsData) store = await getStore();
    const node = await mod.render(store, params);
    clear(main);
    if (needsData) {
      main.append(snapshotStrip(store, nowDate()));
      if (store.rejected.length) main.append(stateBox('error', `${store.rejected.length} published record(s) failed validation in this browser and were hidden.`, 'See Sources & Coverage for details.'));
    } else if (path === '/game-lab') {
      main.append(h('div', { class: 'strip strip-sim' }, kindBadge('simulation'), ' Separate from the evidence modules. Nothing here is a public record, claim or forecast.'));
    }
    main.append(node);
  } catch (err) {
    clear(main);
    main.append(stateBox('error', 'This view could not be loaded.', `${err.message}. The site is static: if you are running it locally, serve the "site" folder over HTTP (opening the file directly will not work). If it is deployed, the published data may be unavailable.`));
    if (needsData) storePromise = null; // allow retry on next navigation
  } finally {
    main.removeAttribute('aria-busy');
  }
  const title = $('#page-title') ?? main;
  title.setAttribute('tabindex', '-1');
  title.focus({ preventScroll: false });
  window.__ROUTE_DONE__ = path;
}

window.addEventListener('hashchange', route);
route();
