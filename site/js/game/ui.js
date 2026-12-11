// Game Lab: seven strategies meet again and again, and the page shows what happens, graphics first.
//   1. Who takes over: a population of the seven strategies, generation by generation (the line race plays by itself on load).
//   2. The winner against every rival: 1,000 rounds against each strategy, who cooperated when, and how the scores built up.
//   3. Peace or feud: how much of the time each strategy spends in lasting cooperation and in mutual defection.
// Every number comes from engine.js (playMatch, runField, evolve). Simulation only: nothing here is evidence about any real country.
// Imports only game modules and the generic DOM helpers.
import { h, svg } from '../ui/dom.js';
import { STRATEGIES, DEFAULT_PAYOFFS, runField, evolve } from './engine.js';

const reduced = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const IDS = STRATEGIES.map((s) => s.id);
const SHORT = { always_cooperate: 'Always cooperate', always_defect: 'Always defect', tit_for_tat: 'Tit-for-tat', generous_tit_for_tat: 'Generous tit-for-tat', grim_trigger: 'Grim trigger', win_stay_lose_shift: 'Win-stay, lose-shift', random: 'Random' };
const BLURB = {
  always_cooperate: 'Always plays nice, whatever happens.', always_defect: 'Always takes the quick win.', tit_for_tat: 'Starts nice, then copies the other side.',
  generous_tit_for_tat: 'Like tit-for-tat, but sometimes forgives.', grim_trigger: 'Nice until betrayed once, then never again.',
  win_stay_lose_shift: 'Keeps a move that paid, switches after one that did not.', random: 'Flips a coin every round.',
};
const COLORS = ['#5ce1ff', '#ff6fb1', '#ffc861', '#7cf2b0', '#b9a3ff', '#ff9d5c', '#9fb4ff'];
const COOP = '#5ce1ff', DEFECT = '#ff6fb1', ONESIDED = '#ffc861';
const ICON = {
  always_cooperate: 'M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 11c0 5.5-7 10-7 10z',
  always_defect: 'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z',
  tit_for_tat: 'M4 9h13M13 5l4 4-4 4M20 15H7M11 11l-4 4 4 4',
  generous_tit_for_tat: 'M4 8h12M12 4l4 4-4 4M20 14H8M12 10l-4 4 4 4M19 4v3M17.5 5.5h3',
  grim_trigger: 'M6 11V8a6 6 0 0 1 12 0v3M5 11h14v10H5zM12 15v3',
  win_stay_lose_shift: 'M20 8a8 8 0 0 0-14-3M4 4v4h4M4 16a8 8 0 0 0 14 3M20 20v-4h-4',
  random: 'M5 5h14v14H5zM9 9h.01M15 15h.01M9 15h.01M15 9h.01M12 12h.01',
};
const svgIcon = (d, cls) => svg('svg', { class: cls, viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' }, svg('path', { d }));
const icon = (id) => svgIcon(ICON[id], 'g-icon');
const CROWN = 'M3 8l4 4 5-7 5 7 4-4-2 11H5z';

// How long every match runs, how often it is repeated, and how long the population contest lasts.
const ROUNDS = 1000, SAMPLES = 12, GENERATIONS = 120, NEWCOMERS = 0.01, PLAY_MS = 5200;
// "Mistakes": the share of moves that go wrong by accident (a misread signal, an incident), for both sides.
const WORLDS = [
  { id: 'calm', label: 'No mistakes', noise: 0, path: 'M3 12h18' },
  { id: 'rare', label: 'Rare mistakes', noise: 0.02, path: 'M3 14h7l2-8 2 8h7' },
  { id: 'often', label: 'Frequent mistakes', noise: 0.05, path: 'M3 13l3-7 3 12 3-12 3 12 3-7h3' },
];

const pct = (x) => Math.round(x * 100);
const list = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const cache = new Map();   // one long contest per world, computed once (the same inputs always give the same result)
function contest(world) {
  if (cache.has(world.id)) return cache.get(world.id);
  const field = runField(IDS, { rounds: ROUNDS, executionNoise: world.noise, samples: SAMPLES });
  const hist = evolve(field.matrix, GENERATIONS, null, NEWCOMERS);
  const fin = hist[GENERATIONS];
  const order = IDS.map((_, i) => i).sort((a, b) => fin[b] - fin[a]);
  const out = { field, hist, order, champion: order[0], clear: fin[order[0]] >= 1.5 * fin[order[1]] };
  cache.set(world.id, out);
  return out;
}

export function render() {
  const st = { world: 1, hero: null, g: 0, playing: false };
  let cur = null;
  const say = h('div', { class: 'visually-hidden', 'aria-live': 'polite' });

  // ---- world switch (mistakes) ----
  const worldBtns = WORLDS.map((w, i) => h('button', { type: 'button', 'aria-pressed': String(i === st.world), 'data-world': w.id, onclick: () => setWorld(i) },
    svgIcon(w.path, 'g-wicon'), h('span', null, w.label)));
  const worldGroup = h('div', { class: 'g-seg', role: 'group', 'aria-label': 'How often a move goes wrong by accident' }, worldBtns);

  // ---- 1. who takes over ----
  const W = 900, H = 330, ml = 44, mr = 16, mt = 14, mb = 30;
  const sx = (g) => ml + (g / GENERATIONS) * (W - ml - mr), sy = (v) => H - mb - v * (H - mb - mt);
  const evoSvg = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'g-evo', role: 'img', 'aria-label': `Share of a population held by each of seven strategies over ${GENERATIONS} generations. The ranking beside the chart gives the exact shares.` });
  for (const v of [0, 0.25, 0.5, 0.75, 1]) evoSvg.append(svg('line', { x1: ml, x2: W - mr, y1: sy(v), y2: sy(v), class: 'kc-grid' }), svg('text', { x: ml - 8, y: sy(v) + 4, class: 'kc-label', 'text-anchor': 'end' }, `${v * 100}%`));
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

  // ---- 2. the winner against every rival ----
  const chips = h('div', { class: 'g-chips', role: 'group', 'aria-label': 'Strategy to compare with all the others' });
  const chipBtns = IDS.map((id) => h('button', { type: 'button', class: 'g-chip', 'data-id': id, title: BLURB[id], 'aria-pressed': 'false', onclick: () => { if (!cur) return; st.hero = id; drawDuels(); refreshChips(); } },
    icon(id), h('span', null, SHORT[id]), svgIcon(CROWN, 'g-crown'), h('span', { class: 'visually-hidden g-win-word' })));
  chips.append(...chipBtns);
  const duelBody = h('tbody');
  const duelTake = h('p', { class: 'g-take' });

  // ---- 3. peace or feud ----
  const feudList = h('ol', { class: 'g-bars', 'aria-label': 'Share of rounds each strategy spends in peace, in one-sided play and in feud' });
  const feudTake = h('p', { class: 'g-take' });

  const heroId = () => st.hero ?? IDS[cur.champion];
  function refreshChips() {
    chipBtns.forEach((b) => {
      const id = b.dataset.id, win = id === IDS[cur.champion];
      b.setAttribute('aria-pressed', String(id === heroId()));
      b.classList.toggle('is-win', win && cur.clear);
      b.querySelector('.g-win-word').textContent = win && cur.clear ? ' (winner of the contest above)' : '';
    });
  }

  // ---- drawing 1: the race ----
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
  function setG(g) {
    st.g = g; drawEvo(g);
    if (g >= GENERATIONS) { const c = IDS[cur.champion], fin = cur.hist[GENERATIONS]; say.textContent = cur.clear ? `${SHORT[c]} takes over with ${pct(fin[cur.champion])}% after ${GENERATIONS} generations.` : `No clear winner after ${GENERATIONS} generations.`; }
  }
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

  // ---- drawing 2: the winner against every rival ----
  const LOGS = [...new Set(Array.from({ length: 70 }, (_, k) => Math.max(1, Math.min(ROUNDS, Math.round(10 ** ((3 * k) / 69)))))) ];
  const lx = (r) => 3 + (Math.log10(r) / 3) * 154, ly = (v) => 46 - (v / 5) * 42;
  const curve = (cum) => LOGS.map((r, k) => `${k ? 'L' : 'M'}${lx(r).toFixed(1)},${ly(cum[r - 1] / r).toFixed(1)}`).join('');
  function strips(a, b) {
    const n = a.length, root = svg('svg', { class: 'g-strips', viewBox: `0 0 ${n * 2} 22`, preserveAspectRatio: 'none', 'aria-hidden': 'true', focusable: 'false' });
    [a, b].forEach((arr, row) => { for (let k = 0; k < n; k++) { const c = arr[k]; root.append(svg('rect', { x: k * 2, y: row * 12, width: 2.05, height: 10, fill: c >= 0.5 ? COOP : DEFECT, 'fill-opacity': (0.16 + 0.84 * Math.abs(2 * c - 1)).toFixed(2) })); } });
    return root;
  }
  function drawDuels() {
    const f = cur.field, hI = IDS.indexOf(heroId()), tally = { ahead: 0, level: 0, behind: 0 };
    const rows = IDS.map((rid, j) => {
      const a = f.matrix[hI][j], b = f.matrix[j][hI], state = Math.abs(a - b) < 0.05 ? 'level' : a > b ? 'ahead' : 'behind';
      tally[state]++;
      const word = { ahead: 'ahead', level: 'level', behind: 'behind' }[state], glyph = { ahead: '\u25B2', level: '=', behind: '\u25BC' }[state];
      const lineSvg = svg('svg', { class: 'g-lines', viewBox: '0 0 160 50', 'aria-hidden': 'true', focusable: 'false' },
        svg('line', { x1: 3, x2: 157, y1: ly(3), y2: ly(3), class: 'g-ref' }), svg('line', { x1: 3, x2: 157, y1: ly(1), y2: ly(1), class: 'g-ref' }),
        svg('path', { d: curve(f.cum[j][hI]), class: 'g-score-line g-rival-line', stroke: COLORS[j] }), svg('path', { d: curve(f.cum[hI][j]), class: 'g-score-line', stroke: COLORS[hI] }));
      return h('tr', null,
        h('th', { scope: 'row', class: 'g-rival' }, h('span', { class: 'g-rival-name' }, icon(rid), h('span', null, j === hI ? `${SHORT[rid]} (itself)` : SHORT[rid]))),
        h('td', null, strips(f.coop[hI][j], f.coop[j][hI])),
        h('td', null, lineSvg),
        h('td', { class: 'g-final' }, h('strong', null, `${a.toFixed(1)} : ${b.toFixed(1)}`), h('span', { class: `g-state g-${state}` }, h('span', { 'aria-hidden': 'true' }, `${glyph} `), word),
          h('span', { class: 'visually-hidden' }, `. ${SHORT[IDS[hI]]} against ${SHORT[rid]} over ${ROUNDS} rounds: ${a.toFixed(2)} to ${b.toFixed(2)} points per round. Both cooperated in ${pct(f.cc[hI][j])}% of rounds and both defected in ${pct(f.dd[hI][j])}%.`)));
    });
    duelBody.replaceChildren(...rows);
    const mean = (xs) => xs.reduce((s, v) => s + v, 0) / xs.length;
    const score = mean(f.matrix[hI]), peace = mean(Array.from(f.cc[hI])), feud = mean(Array.from(f.dd[hI]));
    const name = SHORT[IDS[hI]], n = IDS.length;
    duelTake.replaceChildren(h('strong', null, name), ` earns ${score.toFixed(1)} points per round across the field (3 is lasting peace, 1 lasting feud): ahead of ${tally.ahead} of ${n} opponents, level with ${tally.level}, behind ${tally.behind}. It spends ${pct(peace)}% of its rounds in mutual cooperation and ${pct(feud)}% in mutual defection.`,
      hI === cur.champion && cur.clear && tally.behind > tally.ahead ? ' Winning the population contest is not the same as beating each rival one-on-one: it is the best all-round performer, not the winner of most one-on-one matches.' : '');
  }

  // ---- drawing 3: peace or feud ----
  function drawFeud() {
    const f = cur.field, mean = (xs) => xs.reduce((s, v) => s + v, 0) / xs.length;
    const stats = IDS.map((id, i) => { const cc = mean(Array.from(f.cc[i])), dd = mean(Array.from(f.dd[i])); return { id, i, cc, dd, mid: Math.max(0, 1 - cc - dd) }; }).sort((a, b) => b.cc - a.cc || a.dd - b.dd);
    feudList.replaceChildren(...stats.map((s) => h('li', null,
      h('span', { class: 'g-rank-icon' }, icon(s.id)), h('span', { class: 'g-rank-name' }, SHORT[s.id]),
      svg('svg', { class: 'g-bar-svg', viewBox: '0 0 100 10', preserveAspectRatio: 'none', 'aria-hidden': 'true', focusable: 'false' },
        svg('rect', { x: 0, y: 0, width: (s.cc * 100).toFixed(2), height: 10, fill: COOP }), svg('rect', { x: (s.cc * 100).toFixed(2), y: 0, width: (s.mid * 100).toFixed(2), height: 10, fill: ONESIDED }),
        svg('rect', { x: ((s.cc + s.mid) * 100).toFixed(2), y: 0, width: (s.dd * 100).toFixed(2), height: 10, fill: DEFECT })),
      h('span', { class: 'g-bar-num' }, h('span', { class: 'g-n-peace' }, `${pct(s.cc)}%`), ' ', h('span', { class: 'g-n-feud' }, `${pct(s.dd)}%`),
        h('span', { class: 'visually-hidden' }, `: ${pct(s.cc)}% of rounds in mutual cooperation, ${pct(s.dd)}% in mutual defection`)))));
    const worst = stats.slice().sort((a, b) => b.dd - a.dd)[0], best = stats[0], w = WORLDS[st.world];
    feudTake.replaceChildren(h('strong', null, `${SHORT[worst.id]} ends up in feud ${pct(worst.dd)}% of the time`), ` and ${SHORT[best.id]} keeps the peace ${pct(best.cc)}% of the time. `,
      w.noise > 0 ? 'A feud starts with one accidental defection: a strategy that never forgives, or that answers every slight in kind, cannot find its way back.' : 'With no mistakes, feuds only start when a strategy defects on purpose.');
  }

  // ---- the first graphic ----
  function drawTake() {
    const fin = cur.hist[GENERATIONS], top = cur.order[0], second = cur.order[1];
    if (!cur.clear) { evoTake.replaceChildren(h('strong', null, 'No clear winner. '), `${SHORT[IDS[top]]} (${pct(fin[top])}%) and ${SHORT[IDS[second]]} (${pct(fin[second])}%) are close: strategies that start nice score the same against each other. Switch mistakes on to watch them separate.`); return; }
    const gone = cur.order.filter((i) => fin[i] < 0.03).map((i) => SHORT[IDS[i]]);
    evoTake.replaceChildren(h('strong', null, `${SHORT[IDS[top]]} wins`), ` and holds ${pct(fin[top])}% of the population after ${GENERATIONS} generations.`,
      gone.length ? ` ${list(gone)} almost ${gone.length === 1 ? 'disappears' : 'disappear'}.` : '', WORLDS[st.world].noise > 0 ? ' Mistakes decide it: strategies that cannot forgive get stuck in feuds, and those that forgive too much get exploited.' : '');
  }

  function setWorld(i) {
    st.world = i; cur = contest(WORLDS[i]);
    worldBtns.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    drawTake(); drawDuels(); drawFeud(); refreshChips();
    play(0);
  }
  function start() { setWorld(st.world); }

  const how = h('details', { class: 'g-how' }, h('summary', null, 'How this is simulated'),
    h('ul', null,
      h('li', null, `Every strategy plays every strategy, itself included, for ${ROUNDS.toLocaleString('en')} rounds, repeated ${SAMPLES} times and averaged. Each round both choose to cooperate or defect: both cooperate ${DEFAULT_PAYOFFS.R} points each, both defect ${DEFAULT_PAYOFFS.P} each, a lone defector ${DEFAULT_PAYOFFS.T} and the betrayed side ${DEFAULT_PAYOFFS.S}.`),
      h('li', null, 'A mistake flips a move the player meant to make; the other side sees what really happened and may answer it.'),
      h('li', null, `The population contest starts with equal shares. Each generation a strategy grows in proportion to how well it scores against the current mix, and ${pct(NEWCOMERS)}% of every generation are newcomers who pick a strategy at random, so nobody disappears for good.`)),
    h('ul', { class: 'g-strategy-list' }, STRATEGIES.map((s) => h('li', null, icon(s.id), h('span', null, h('strong', null, SHORT[s.id]), ': ', s.description)))));

  const page = h('div', { class: 'game' },
    h('h1', { id: 'page-title', class: 'visually-hidden', tabindex: '-1' }, 'Game Lab: which strategy wins when rivals meet again and again?'),
    h('div', { class: 'g-bar' }, worldGroup, h('p', { class: 'g-badge' }, h('span', { 'aria-hidden': 'true' }, '\u25B2 '), 'SIMULATION ONLY: teaching models, not evidence about any real country.')),
    h('section', { class: 'panel g-panel', 'aria-labelledby': 'g-h1' }, h('h2', { id: 'g-h1' }, 'Who takes over'),
      h('div', { class: 'g-evo-grid' }, evoSvg, rankList),
      h('div', { class: 'g-scrub' }, playBtn, gen, genOut), evoTake),
    h('section', { class: 'panel g-panel', 'aria-labelledby': 'g-h2' },
      h('div', { class: 'g-head' }, h('h2', { id: 'g-h2' }, `The winner against every rival, ${ROUNDS.toLocaleString('en')} rounds each`), chips),
      h('div', { class: 'table-wrap', tabindex: '0' }, h('table', { class: 'g-duels' },
        h('caption', { class: 'visually-hidden' }, 'The chosen strategy against each of the seven strategies: who cooperated when, how the average score built up, and the final average score per round.'),
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Rival'), h('th', { scope: 'col' }, 'Moves, round 1 to 1,000 (top: chosen, bottom: rival)'), h('th', { scope: 'col' }, 'Average score so far (log scale)'), h('th', { scope: 'col' }, 'Final'))),
        duelBody)),
      h('div', { class: 'g-key', 'aria-hidden': 'true' }, h('span', null, h('i', { class: 'k-coop' }), 'cooperates'), h('span', null, h('i', { class: 'k-defect' }), 'defects'), h('span', null, h('i', { class: 'k-mixed' }), 'faded: mixed'),
        h('span', null, h('i', { class: 'k-line' }), 'thick line: chosen; thin dashed: rival'), h('span', null, 'dotted lines: 3 = lasting peace, 1 = lasting feud')),
      duelTake),
    h('section', { class: 'panel g-panel', 'aria-labelledby': 'g-h3' },
      h('div', { class: 'g-head' }, h('h2', { id: 'g-h3' }, 'Peace or feud'),
        h('div', { class: 'g-key', 'aria-hidden': 'true' }, h('span', null, h('i', { class: 'k-coop' }), 'both cooperate'), h('span', null, h('i', { class: 'k-one' }), 'one side exploits'), h('span', null, h('i', { class: 'k-defect' }), 'both defect'))),
      feudList, feudTake),
    how,
    h('p', { class: 'muted small' }, 'Why this matters for real countries: ', h('a', { href: '#/ideas' }, 'the ideas behind the scoreboard'), ' \u00B7 ', h('a', { href: '#/what-if' }, 'the what-if scenarios on real country pairs')),
    say);
  syncBtn();
  page.__start = start; page.__stop = stop;
  return page;
}

// Called by the router once the page is in the document. The long contest is computed here, after the page frame has been painted.
export function afterRender(main) {
  const page = main?.querySelector?.('.game');
  if (!page) return;
  const t = setTimeout(() => page.__start?.(), 30);
  const stopWatch = new MutationObserver(() => { if (!document.body.contains(page)) { clearTimeout(t); stopWatch.disconnect(); page.__stop?.(); } });
  stopWatch.observe(document.body, { childList: true, subtree: true });
}
