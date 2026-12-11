// App shell: hash router, honest loading and error states, focus management, background effects.
// Plain ES modules; no build step. All URLs are relative, so any GitHub Pages base path works.
import { h, clear, $ } from './ui/dom.js';
import { stateBox } from './ui/components.js';
import { startStarfield } from './ui/fx.js';

// The Game Lab page (simulation code, loaded from ./game/ui.js) with the real-countries section mounted into its slot. The two modules never import
// each other: only this router composes them, so simulation output and real-world data stay separate (tests/isolation.test.js).
async function composeGameLab() {
  const [game, real] = await Promise.all([import('./game/ui.js'), import('./ui/pages/gamelab-real.js')]);
  return {
    render: async (...args) => {
      const node = await game.render(...args);
      const slot = node.querySelector('[data-real-slot]');
      try { slot?.replaceWith(await real.render()); } catch { slot?.remove(); }   // the simulation stands on its own if the real data cannot be loaded
      return node;
    },
    afterRender: game.afterRender,
  };
}
// [path, label, loader, inMainNav]. Footer pages (ideas, sources, method) are linked from the footer only.
const ROUTES = [
  ['/', 'Overview', () => import('./ui/pages/home.js'), true],
  ['/world', 'World behaviour', () => import('./ui/pages/world.js'), true],
  ['/organizations', 'Organizations', () => import('./ui/pages/organizations.js'), true],
  ['/game-lab', 'Game Lab', composeGameLab, true],
  ['/what-if', 'What if?', () => import('./ui/pages/whatif.js'), true],
  ['/ideas', 'The ideas behind it', () => import('./ui/pages/ideas.js'), false],
  ['/sources', 'Sources and coverage', () => import('./ui/pages/sources.js'), false],
  ['/method', 'Method and limits', () => import('./ui/pages/method.js'), false],
];
const ALIASES = { '/trends': '/world' };
const DESCRIPTIONS = {
  '/': 'A free scoreboard of what politicians and governments actually do: who keeps the peace, whose words become deeds, and where the trends point. Years of news events, the same rules for everyone.',
  '/world': 'Compare how countries behave: second chances, breaking the peace, words versus deeds, tit-for-tat reflex and steadiness, with tested one-year projections.',
  '/organizations': 'Do members of NATO, the EU, BRICS and other organizations treat each other better than they treat outsiders? Evidence with ranges, not slogans.',
  '/game-lab': 'Watch seven strategies compete for a thousand rounds, with and without mistakes: which one takes over, how the winner fares against each rival, and which get stuck in feuds.',
  '/what-if': 'Pick two countries and replay the next year with one side playing a different strategy, calibrated on how each side has really reacted in the news record.',
  '/ideas': 'The ideas behind the scoreboard: the prisoner\u2019s dilemma, tit-for-tat, forgiveness and the shadow of the future, in plain words.',
  '/sources': 'Where the data comes from, what it covers and what is missing.',
  '/method': 'How the measures are computed, how projections are tested, and what this site cannot tell you.',
};

function buildNav(current) {
  const nav = $('#site-nav');
  clear(nav);
  nav.append(h('ul', null, ROUTES.filter((r) => r[3]).map(([path, label]) => h('li', null, h('a', { href: `#${path}`, 'aria-current': path === current ? 'page' : false }, label)))));
}

export function parseHash(hash = location.hash) {
  const raw = hash.replace(/^#/, '') || '/';
  const [p, query = ''] = raw.split('?');
  return { path: ALIASES[p] ?? p, params: Object.fromEntries(new URLSearchParams(query)) };
}

function setMeta(path, label) {
  document.title = path === '/' ? 'Civic Signal: is the world learning to cooperate? A scoreboard of how every country behaves' : `${label} | Civic Signal`;
  const d = $('meta[name="description"]');
  if (d && DESCRIPTIONS[path]) d.setAttribute('content', DESCRIPTIONS[path]);
}

let lastPath = null;
export async function route() {
  const { path: wanted, params } = parseHash();
  const found = ROUTES.find(([p]) => p === wanted) ?? ROUTES[0];
  const [path, label, loader] = found;
  const main = $('#app');
  buildNav(path);
  setMeta(path, label);
  clear(main);
  main.setAttribute('aria-busy', 'true');
  main.append(stateBox('loading', 'Loading...', 'Fetching the published data.'));
  try {
    const mod = await loader();
    const node = await mod.render(null, params);
    clear(main);
    main.append(node);
    mod.afterRender?.(main);
  } catch (err) {
    clear(main);
    main.append(stateBox('error', 'This view could not be loaded.', `${err.message}. The site is static: if you are running it locally, serve the "site" folder over HTTP (opening the file directly will not work).`));
  } finally {
    main.removeAttribute('aria-busy');
  }
  const title = $('#page-title') ?? main;
  title.setAttribute('tabindex', '-1');
  const samePage = path === lastPath;  // changing a filter on the same page keeps the reader where they are
  title.focus({ preventScroll: samePage });
  if (!samePage) window.scrollTo({ top: 0 });
  lastPath = path;
  window.__ROUTE_DONE__ = path;
}

startStarfield($('#bg-canvas'));
window.addEventListener('hashchange', route);
route();
