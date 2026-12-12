// Game Lab: one simulated contest, drawn as a race, and a way to submit a new strategy.
//   1. Who takes over: a population of ten strategies in a world where accidents happen, generation by generation (plays by itself on load).
//   2. A slot where the router mounts the real-countries section (this module never imports real-world code; see tests/isolation.test.js).
//   3. How to submit a new strategy.
// Every number comes from engine.js (playMatch, runField, evolve, runScenario). A simulation: nothing here is evidence about any real country.
// Imports only game modules and the generic DOM helpers.
import { h, svg } from '../ui/dom.js';
import { STRATEGIES, SCENARIOS, GENERATIONS, NEWCOMERS, DEFAULT_PAYOFFS, runScenario } from './engine.js';

const reduced = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const IDS = STRATEGIES.map((s) => s.id);
const SHORT = Object.fromEntries(STRATEGIES.map((s) => [s.id, s.short ?? s.label]));
const COLORS = STRATEGIES.map((s) => s.color ?? '#aebfac');
const FAMILY = { reciprocator: 'Reciprocators', pushover: 'Pushovers', aggressor: 'Aggressors', erratic: 'Erratic players' };
const svgIcon = (d, cls) => svg('svg', { class: cls, viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' }, svg('path', { d }));
const icon = (id) => svgIcon(STRATEGIES.find((s) => s.id === id)?.icon ?? 'M5 5h14v14H5z', 'g-icon');
const CROWN = 'M3 8l4 4 5-7 5 7 4-4-2 11H5z';

// The one world shown: accidents happen. Lean settings (12 repeats, no per-round curves) keep the page fast: a tenth of a second of work.
const PLAY_MS = 5200, SAMPLES = 12;
const SC = SCENARIOS.find((s) => s.id === 'accidents');
const REPO = 'https://github.com/lightuponcloud/civic-signal';
const PROMPT = `You are helping me add a new strategy to the Game Lab of Civic Signal (${REPO}), a plain JavaScript project with no build step.

My idea: <describe your strategy in one or two sentences: what it does in the first round, how it reacts to what the other side did, to accidents and to being misread, and which real-world behaviour it stands for>.

Do this:
1. Read docs/ADD_A_STRATEGY.md and site/js/game/engine.js.
2. In site/js/game/engine.js add an entry to STRATEGIES (id, short, blurb, family, color, icon, label, description, simplification) and a matching case in decide(strategyId, history, params, rng). history is an array of { mine, theirPerceived } with values 'C' or 'D'; return 'C' or 'D'. Be deterministic apart from rng().
3. Add a test to tests/game.test.js: the strategy follows its own rules in a short match, and runScenario still gives the winners listed in SCENARIOS. If my strategy honestly changes a winner, update that scenario's "expected" and say so.
4. Run tools/run-tests.ps1 (Windows) or tools/run-tests.sh. Everything must pass.
5. Open a pull request in the official GitHub repository (${REPO}) with the idea in plain words, the real-world behaviour it stands for, and the share it reaches in each of the worlds listed in SCENARIOS.

Rules: simulation only, never present it as evidence about a real country or person; no accusations; no network calls; no external libraries.`;

const pct = (x) => Math.round(x * 100);
const list = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
let cached = null;

export function render() {
  const st = { g: 0, playing: false };
  let cur = null;
  const say = h('div', { class: 'visually-hidden', 'aria-live': 'polite' });

  // ---- 1. who takes over ----
  const W = 900, H = 330, ml = 44, mr = 16, mt = 14, mb = 30;
  let ymax = 1;   // the vertical scale follows the biggest share, so the lines are not squeezed into a corner
  const sx = (g) => ml + (g / GENERATIONS) * (W - ml - mr), sy = (v) => H - mb - (v / ymax) * (H - mb - mt);
  const evoSvg = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'g-evo', role: 'img', 'aria-label': `Simulated population: share held by each of ${IDS.length} strategies over ${GENERATIONS} generations. The ranking beside the chart gives the exact shares.` });
  const grid = svg('g');
  const drawAxis = () => grid.replaceChildren(...[0, 0.5, 1].flatMap((k) => [svg('line', { x1: ml, x2: W - mr, y1: sy(k * ymax), y2: sy(k * ymax), class: 'kc-grid' }), svg('text', { x: ml - 8, y: sy(k * ymax) + 4, class: 'kc-label', 'text-anchor': 'end' }, `${Math.round(k * ymax * 100)}%`)]));
  drawAxis(); evoSvg.append(grid);
  for (const g of [0, 30, 60, 90, 120]) evoSvg.append(svg('text', { x: sx(g), y: H - 8, class: 'kc-label', 'text-anchor': g === 0 ? 'start' : g === GENERATIONS ? 'end' : 'middle' }, g === GENERATIONS ? `${g} generations` : String(g)));
  const cursor = svg('line', { y1: mt, y2: H - mb, class: 'g-cursor' });
  const lines = IDS.map((_, i) => svg('path', { class: 'g-line', stroke: COLORS[i] }));
  const dots = IDS.map((_, i) => svg('circle', { class: 'g-dot', r: 5, fill: COLORS[i] }));
  evoSvg.append(cursor, ...lines, ...dots);
  const rankRows = IDS.map((id, i) => {
    const bar = svg('rect', { class: 'g-rank-fill', height: 8, fill: COLORS[i], width: 0 });
    const val = h('strong', null, '');
    const li = h('li', { 'data-id': id }, h('span', { class: 'g-rank-icon' }, icon(id), svgIcon(CROWN, 'g-crown')), h('span', { class: 'g-rank-name' }, SHORT[id], h('span', { class: 'visually-hidden g-win-word' })),
      svg('svg', { class: 'g-rank-bar', viewBox: '0 0 100 8', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, svg('rect', { class: 'g-rank-track', width: 100, height: 8 }), bar), val);
    return { id, i, li, bar, val };
  });
  const rankList = h('ol', { class: 'g-rank', 'aria-label': 'Share of the population now' }, rankRows.map((r) => r.li));
  const playBtn = h('button', { class: 'g-round-btn', type: 'button' });
  const gen = h('input', { id: 'g-gen', type: 'range', min: '0', max: String(GENERATIONS), step: '1', value: '0', 'aria-label': 'Generation' });
  const genOut = h('output', { for: 'g-gen', class: 'g-out' });
  const evoTake = h('p', { class: 'g-take' });
  const evoReal = h('p', { class: 'g-real' });

  function drawEvo(g) {
    const hist = cur.hist, x = sx(g);
    IDS.forEach((_, i) => {
      let d = '';
      for (let k = 0; k <= g; k++) d += `${k ? 'L' : 'M'}${sx(k).toFixed(1)},${sy(hist[k][i]).toFixed(1)}`;
      lines[i].setAttribute('d', d); dots[i].setAttribute('cx', x.toFixed(1)); dots[i].setAttribute('cy', sy(hist[g][i]).toFixed(1));
    });
    cursor.setAttribute('x1', x.toFixed(1)); cursor.setAttribute('x2', x.toFixed(1));
    const order = rankRows.slice().sort((a, b) => hist[g][b.i] - hist[g][a.i] || a.i - b.i);
    const done = g >= GENERATIONS;
    order.forEach((r, k) => {
      const v = hist[g][r.i];
      r.bar.setAttribute('width', (v * 100).toFixed(1)); r.val.textContent = `${pct(v)}%`;
      const win = done && cur.clear && r.i === cur.champion;
      r.li.classList.toggle('is-win', win); r.li.querySelector('.g-win-word').textContent = win ? ' (winner)' : '';
      if (rankList.children[k] !== r.li) rankList.insertBefore(r.li, rankList.children[k] ?? null);
    });
    evoSvg.classList.toggle('is-final', done && cur.clear);
    lines.forEach((l, i) => l.classList.toggle('is-win', done && cur.clear && i === cur.champion));
    dots.forEach((d, i) => d.classList.toggle('is-win', done && cur.clear && i === cur.champion));
    gen.value = String(g); genOut.textContent = `generation ${g} of ${GENERATIONS}`; gen.setAttribute('aria-valuetext', genOut.textContent);
  }

  // ---- animation ----
  let timer = 0, startAt = 0, fromG = 0;
  const stop = () => { clearInterval(timer); timer = 0; st.playing = false; syncBtn(); };
  function syncBtn() {
    const done = st.g >= GENERATIONS, label = st.playing ? 'Pause' : done ? 'Watch again' : 'Play';
    playBtn.replaceChildren(svgIcon(st.playing ? 'M8 5v14M16 5v14' : done ? 'M20 12a8 8 0 1 1-3-6.2M20 4v5h-5' : 'M7 5l12 7-12 7z', 'g-icon'));
    playBtn.setAttribute('aria-label', label); playBtn.setAttribute('title', label);
  }
  function setG(g) { st.g = g; drawEvo(g); if (g >= GENERATIONS) say.textContent = evoTake.textContent; }
  function play(from = 0) {
    stop(); fromG = from;
    if (reduced()) { setG(GENERATIONS); syncBtn(); return; }
    st.playing = true; startAt = performance.now();
    timer = setInterval(() => {
      const g = Math.min(GENERATIONS, fromG + Math.round(((performance.now() - startAt) / PLAY_MS) * GENERATIONS));
      setG(g); if (g >= GENERATIONS) stop();
    }, 33);
    setG(from); syncBtn();
  }
  playBtn.addEventListener('click', () => { if (st.playing) stop(); else play(st.g >= GENERATIONS ? 0 : st.g); });
  gen.addEventListener('input', () => { stop(); setG(+gen.value); syncBtn(); });

  function start() {
    cur = cached ??= runScenario(SC, undefined, { samples: SAMPLES, detail: false });
    ymax = [0.25, 0.5, 0.75, 1].find((v) => Math.max(...cur.hist.flat()) <= v - 0.02) ?? 1; drawAxis();
    const fin = cur.hist[GENERATIONS], top = cur.champion, second = cur.order[1];
    const gone = cur.order.filter((i) => fin[i] < 0.03).map((i) => SHORT[IDS[i]]);
    const fam = Object.entries(cur.families).sort((a, b) => b[1] - a[1])[0];
    evoTake.replaceChildren(
      h('strong', null, cur.clear ? `${SHORT[IDS[top]]} wins` : `${FAMILY[fam[0]]} take over`),
      cur.clear ? ` and holds ${pct(fin[top])}% of the population after ${GENERATIONS} generations. ${SC.why}` : `: ${pct(fam[1])}% together, led by ${SHORT[IDS[top]]} (${pct(fin[top])}%) with ${SHORT[IDS[second]]} close behind (${pct(fin[second])}%). ${SC.why}`,
      gone.length ? ` ${list(gone)} almost ${gone.length === 1 ? 'disappears' : 'disappear'}.` : '');
    evoReal.replaceChildren(h('strong', null, 'In the real world: '), SC.example);
    play(0);
  }

  // ---- submit a strategy ----
  const promptBox = h('textarea', { class: 'g-prompt', id: 'g-prompt', readonly: true, rows: '15', 'aria-label': 'Prompt to give to an AI assistant' }, PROMPT);
  const copied = h('p', { class: 'g-copied', role: 'status', 'aria-live': 'polite' });
  let copiedTimer = 0;
  const copyBtn = h('button', { class: 'btn g-copy', type: 'button', onclick: async () => {
    let ok = false;
    promptBox.focus(); promptBox.select();
    try { ok = !!document.execCommand?.('copy'); } catch { ok = false; }     // works inside the click itself, with no permission prompt
    if (!ok) { try { ok = await Promise.race([navigator.clipboard.writeText(PROMPT).then(() => true), new Promise((r) => setTimeout(() => r(false), 700))]); } catch { ok = false; } }   // never wait forever for a permission prompt
    promptBox.setSelectionRange(0, 0); copyBtn.focus();
    copied.textContent = ok ? 'Prompt copied. Paste it into your AI assistant and fill in your idea.' : 'Could not copy automatically: select the text and press Ctrl+C.';
    copied.classList.add('is-on'); clearTimeout(copiedTimer); copiedTimer = setTimeout(() => { copied.classList.remove('is-on'); copied.textContent = ''; }, 5000);
  } }, svgIcon('M9 9h10v11H9zM5 15V4h10', 'g-icon g-icon-ink'), 'Copy the prompt');
  const submit = h('section', { class: 'panel g-panel g-submit', 'aria-labelledby': 'g-h4' }, h('h2', { id: 'g-h4' }, 'Think you have a better strategy?'),
    h('ol', { class: 'g-steps' },
      h('li', null, h('strong', null, 'Describe it.'), ' Copy the prompt, fill in your idea and give it to your AI assistant (or write the code yourself).'),
      h('li', null, h('strong', null, 'Test it.'), ' It adds one entry to ', h('code', null, 'site/js/game/engine.js'), ' and checks it against the same worlds.'),
      h('li', null, h('strong', null, 'Send it.'), ' Open a pull request in the official GitHub repository.')),
    h('div', { class: 'g-prompt-wrap' }, promptBox),
    h('div', { class: 'g-controls' }, copyBtn,
      h('a', { class: 'btn btn-ghost', href: REPO, target: '_blank', rel: 'noopener noreferrer' }, svgIcon('M14 4h6v6M20 4L10 14M18 14v6H4V6h6', 'g-icon'), 'Official GitHub repository'),
      h('a', { class: 'btn btn-ghost', href: `${REPO}/blob/main/docs/ADD_A_STRATEGY.md`, target: '_blank', rel: 'noopener noreferrer' }, 'Read the guide')),
    copied);

  const how = h('details', { class: 'g-how' }, h('summary', null, 'How this is simulated'),
    h('ul', null,
      h('li', null, 'This page\u2019s race is a simulation: teaching models with assumed payoffs, not evidence about any real country, person or organisation. The section below it uses real data and does not feed the simulation.'),
      h('li', null, `Every strategy plays every strategy, itself included, for 1,000 rounds, repeated ${SAMPLES} times and averaged. Each round both choose to cooperate or defect: both cooperate ${DEFAULT_PAYOFFS.R} points each, both defect ${DEFAULT_PAYOFFS.P} each, a lone defector ${DEFAULT_PAYOFFS.T} and the betrayed side ${DEFAULT_PAYOFFS.S}.`),
      h('li', null, 'Accidents: 5% of moves go wrong, so a player does the opposite of what it meant. The other side sees what really happened and may answer it.'),
      h('li', null, `The population contest starts with equal shares. Each generation a strategy grows in proportion to how well it scores against the current mix, and ${pct(NEWCOMERS)}% of every generation are newcomers who pick a strategy at random, so nobody disappears for good.`)),
    h('ul', { class: 'g-strategy-list' }, STRATEGIES.map((s) => h('li', null, icon(s.id), h('span', null, h('strong', null, SHORT[s.id]), ': ', s.description)))));

  const page = h('div', { class: 'game' },
    h('h1', { id: 'page-title', class: 'visually-hidden', tabindex: '-1' }, 'Game Lab: which strategy wins when accidents happen, and how real countries play the same game'),
    h('section', { class: 'panel g-panel', 'aria-labelledby': 'g-h1' }, h('h2', { id: 'g-h1' }, 'Which strategy wins when accidents happen?'),
      h('div', { class: 'g-evo-grid' }, evoSvg, rankList),
      h('div', { class: 'g-scrub' }, playBtn, gen, genOut), evoTake, evoReal),
    h('div', { 'data-real-slot': '' }),
    submit, how,
    h('p', { class: 'muted small' }, 'Why this matters for real countries: ', h('a', { href: '#/ideas' }, 'the ideas behind the scoreboard'), ' \u00B7 ', h('a', { href: '#/what-if' }, 'the what-if scenarios on real country pairs')),
    say);
  syncBtn();
  page.__start = start; page.__stop = () => { stop(); clearTimeout(copiedTimer); };
  return page;
}

// Called by the router once the page is in the document. The simulation is computed here, after the page frame has been painted.
export function afterRender(main) {
  const page = main?.querySelector?.('.game');
  if (!page) return;
  const t = setTimeout(() => page.__start?.(), 30);
  const stopWatch = new MutationObserver(() => { if (!document.body.contains(page)) { clearTimeout(t); stopWatch.disconnect(); page.__stop?.(); } });
  stopWatch.observe(document.body, { childList: true, subtree: true });
}
