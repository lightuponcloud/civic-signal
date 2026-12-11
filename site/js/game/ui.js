// Game Lab: which strategy wins depends on the world. Seven real-world conditions, one question each, answered by the same simulation.
//   Top: a tile per condition (no second meeting, accidents, bad intelligence, a referee, an alliance...) with who takes over under it.
//   1. Who takes over: the chosen condition's population contest, generation by generation (plays by itself on load).
//   2. The winner against every rival: 1,000 rounds against each strategy, who cooperated when, and how the scores built up.
//   3. Peace or feud: how much of the time each strategy spends in lasting cooperation and in mutual defection.
//   Last: how to submit a new strategy.
// Every number comes from engine.js (playMatch, runField, evolve, runScenario). Simulation only: nothing here is evidence about any real country.
// Imports only game modules and the generic DOM helpers.
import { h, svg } from '../ui/dom.js';
import { STRATEGIES, SCENARIOS, GENERATIONS, NEWCOMERS, DEFAULT_PAYOFFS, runScenario } from './engine.js';

const reduced = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const IDS = STRATEGIES.map((s) => s.id);
const SHORT = Object.fromEntries(STRATEGIES.map((s) => [s.id, s.short ?? s.label]));
const BLURB = Object.fromEntries(STRATEGIES.map((s) => [s.id, s.blurb ?? s.description]));
const COLORS = STRATEGIES.map((s) => s.color ?? '#a9bbd0');
const COOP = '#5ce1ff', DEFECT = '#ff6fb1', ONESIDED = '#ffc861';
const FAMILY = {
  reciprocator: { name: 'Reciprocators', hint: 'start nice and answer in kind', color: '#7cf2b0' },
  pushover: { name: 'Pushovers', hint: 'cooperate whatever happens', color: '#5ce1ff' },
  aggressor: { name: 'Aggressors', hint: 'take what they can', color: '#ff6fb1' },
  erratic: { name: 'Erratic players', hint: 'flip a coin', color: '#a9bbd0' },
};
const svgIcon = (d, cls) => svg('svg', { class: cls, viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' }, svg('path', { d }));
const icon = (id) => svgIcon(STRATEGIES.find((s) => s.id === id)?.icon ?? 'M5 5h14v14H5z', 'g-icon');
const CROWN = 'M3 8l4 4 5-7 5 7 4-4-2 11H5z';

// How long the matches run, and how long the animation of the population contest takes.
const ROUNDS = 1000, PLAY_MS = 5200;
const REPO = 'https://github.com/lightuponcloud/civic-signal';
const PROMPT = `You are helping me add a new strategy to the Game Lab of Civic Signal (${REPO}), a plain JavaScript project with no build step.

My idea: <describe your strategy in one or two sentences: what it does in the first round, how it reacts to what the other side did, to accidents and to being misread, and which real-world behaviour it stands for>.

Do this:
1. Read docs/ADD_A_STRATEGY.md and site/js/game/engine.js.
2. In site/js/game/engine.js add an entry to STRATEGIES (id, short, blurb, family, color, icon, label, description, simplification) and a matching case in decide(strategyId, history, params, rng). history is an array of { mine, theirPerceived } with values 'C' or 'D'; return 'C' or 'D'. Be deterministic apart from rng().
3. Add a test to tests/game.test.js: the strategy follows its own rules in a short match, and runScenario still gives the winners listed in SCENARIOS. If my strategy honestly changes a winner, update that scenario's "expected" and say so.
4. Run tools/run-tests.ps1 (Windows) or tools/run-tests.sh. Everything must pass.
5. Open a pull request on GitHub (${REPO}/compare) with the idea in plain words, the real-world behaviour it stands for, and the share it reaches in each of the seven scenarios (the Game Lab shows them).

Rules: simulation only, never present it as evidence about a real country or person; no accusations; no network calls; no external libraries.`;

const pct = (x) => Math.round(x * 100);
const list = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const cache = new Map();   // one long contest per condition, computed once (the same inputs always give the same result)
function contest(sc) {
  if (!cache.has(sc.id)) cache.set(sc.id, runScenario(sc));
  return cache.get(sc.id);
}
const topFamily = (c) => Object.entries(c.families).sort((a, b) => b[1] - a[1])[0];

export function render() {
  const st = { sc: 3, hero: null, g: 0, playing: false };
  let cur = null, tileTimer = 0;
  const say = h('div', { class: 'visually-hidden', 'aria-live': 'polite' });
  const sc = () => SCENARIOS[st.sc];

  // ---- the conditions: one tile each, with who takes over under it ----
  const tiles = SCENARIOS.map((s, i) => {
    const famBar = svg('svg', { class: 'g-tile-bar', viewBox: '0 0 100 6', preserveAspectRatio: 'none', 'aria-hidden': 'true', focusable: 'false' }, svg('rect', { width: 100, height: 6, class: 'g-rank-track' }));
    const swatch = h('span', { class: 'g-tile-swatch' });
    const name = h('span', { class: 'g-tile-name' }, 'calculating\u2026');
    const share = h('strong', { class: 'g-tile-pct' });
    const hidden = h('span', { class: 'visually-hidden' });
    const btn = h('button', { type: 'button', class: 'g-tile', 'aria-pressed': String(i === st.sc), 'data-id': s.id, title: s.example, onclick: () => setScenario(i) },
      h('span', { class: 'g-tile-top' }, svgIcon(s.icon, 'g-wicon'), h('span', { class: 'g-tile-title' }, s.title)),
      h('span', { class: 'g-tile-win' }, swatch, name, share), famBar, hidden);
    return { s, btn, famBar, swatch, name, share, hidden };
  });
  const tileGroup = h('div', { class: 'g-tiles', role: 'group', 'aria-label': 'Real-world condition: choose one to see who takes over' }, tiles.map((t) => t.btn));
  function fillTile(i) {
    const t = tiles[i], c = contest(SCENARIOS[i]), fin = c.hist[GENERATIONS];
    let x = 0;
    t.famBar.querySelectorAll('.g-fam').forEach((n) => n.remove());
    for (const f of Object.keys(FAMILY)) { const w = (c.families[f] ?? 0) * 100; if (w > 0.2) t.famBar.append(svg('rect', { class: 'g-fam', x: x.toFixed(2), y: 0, width: w.toFixed(2), height: 6, fill: FAMILY[f].color })); x += w; }
    const [fam, famShare] = topFamily(c), id = IDS[c.champion];
    if (c.clear) {
      t.swatch.replaceChildren(icon(id)); t.name.textContent = SHORT[id]; t.share.textContent = `${pct(fin[c.champion])}%`;
      t.hidden.textContent = `. ${SHORT[id]} takes over with ${pct(fin[c.champion])}%.`;
    } else {
      t.swatch.replaceChildren(svgIcon('M12 3l8 4.5v9L12 21l-8-4.5v-9z', 'g-icon')); t.name.textContent = FAMILY[fam].name; t.share.textContent = `${pct(famShare)}%`;
      t.hidden.textContent = `. ${FAMILY[fam].name} hold ${pct(famShare)}% together.`;
    }
    t.btn.classList.add('is-ready');
  }

  // ---- 1. who takes over ----
  const W = 900, H = 330, ml = 44, mr = 16, mt = 14, mb = 30;
  let ymax = 1;   // the vertical scale follows the biggest share of the chosen condition, so the lines are not squeezed into a corner
  const sx = (g) => ml + (g / GENERATIONS) * (W - ml - mr), sy = (v) => H - mb - (v / ymax) * (H - mb - mt);
  const evoSvg = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'g-evo', role: 'img', 'aria-label': `Share of a population held by each of ${IDS.length} strategies over ${GENERATIONS} generations. The ranking beside the chart gives the exact shares.` });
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

  // ---- 2. the winner against every rival ----
  const chips = h('div', { class: 'g-chips', role: 'group', 'aria-label': 'Strategy to compare with all the others' });
  const chipBtns = IDS.map((id) => h('button', { type: 'button', class: 'g-chip', 'data-id': id, title: BLURB[id], 'aria-pressed': 'false', onclick: () => { if (!cur) return; st.hero = id; drawDuels(); refreshChips(); } },
    icon(id), h('span', null, SHORT[id]), svgIcon(CROWN, 'g-crown'), h('span', { class: 'visually-hidden g-win-word' })));
  chips.append(...chipBtns);
  const duelBody = h('tbody');
  const duelHead = h('th', { scope: 'col' });
  const duelTake = h('p', { class: 'g-take' });

  // ---- 3. peace or feud ----
  const feudList = h('ol', { class: 'g-bars', 'aria-label': 'Share of rounds each strategy spends in peace, in one-sided play and in feud' });
  const feudTake = h('p', { class: 'g-take' });

  const heroId = () => st.hero ?? IDS[cur.champion];
  function refreshChips() {
    chipBtns.forEach((b) => {
      const id = b.dataset.id, win = id === IDS[cur.champion] && cur.clear;
      b.setAttribute('aria-pressed', String(id === heroId()));
      b.classList.toggle('is-win', win);
      b.querySelector('.g-win-word').textContent = win ? ' (winner of the contest above)' : '';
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
    if (g >= GENERATIONS) say.textContent = evoTake.textContent;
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
  const strips = (a, b) => {
    const n = a.length, root = svg('svg', { class: 'g-strips', viewBox: `0 0 ${n * 2} 22`, preserveAspectRatio: 'none', 'aria-hidden': 'true', focusable: 'false' });
    [a, b].forEach((arr, row) => { for (let k = 0; k < n; k++) { const c = arr[k]; root.append(svg('rect', { x: k * 2, y: row * 12, width: 2.05, height: 10, fill: c >= 0.5 ? COOP : DEFECT, 'fill-opacity': (0.16 + 0.84 * Math.abs(2 * c - 1)).toFixed(2) })); } });
    return root;
  };
  function drawDuels() {
    const f = cur.field, hI = IDS.indexOf(heroId()), tally = { ahead: 0, level: 0, behind: 0 }, R = f.rounds;
    const logs = [...new Set(Array.from({ length: 70 }, (_, k) => Math.max(1, Math.min(R, Math.round(10 ** ((Math.log10(R) * k) / 69))))))];
    const per = (cum, r) => cum[r - 1] / r;
    let lo = 0, hi = 5;
    for (const j of IDS.keys()) for (const r of logs) { lo = Math.min(lo, per(f.cum[hI][j], r), per(f.cum[j][hI], r)); hi = Math.max(hi, per(f.cum[hI][j], r), per(f.cum[j][hI], r)); }
    const lx = (r) => 3 + (R > 1 ? Math.log10(r) / Math.log10(R) : 0) * 154, ly = (v) => 46 - ((v - lo) / (hi - lo)) * 42;
    const curve = (cum) => logs.map((r, k) => `${k ? 'L' : 'M'}${lx(r).toFixed(1)},${ly(per(cum, r)).toFixed(1)}`).join('');
    const rows = IDS.map((rid, j) => {
      const a = f.matrix[hI][j], b = f.matrix[j][hI], state = Math.abs(a - b) < 0.05 ? 'level' : a > b ? 'ahead' : 'behind';
      tally[state]++;
      const glyph = { ahead: '\u25B2', level: '=', behind: '\u25BC' }[state];
      const lineSvg = svg('svg', { class: 'g-lines', viewBox: '0 0 160 50', 'aria-hidden': 'true', focusable: 'false' },
        ...[1, 3].filter((v) => v > lo && v < hi).map((v) => svg('line', { x1: 3, x2: 157, y1: ly(v), y2: ly(v), class: 'g-ref' })),
        svg('path', { d: curve(f.cum[j][hI]), class: 'g-score-line g-rival-line', stroke: COLORS[j] }), svg('path', { d: curve(f.cum[hI][j]), class: 'g-score-line', stroke: COLORS[hI] }));
      return h('tr', null,
        h('th', { scope: 'row', class: 'g-rival' }, h('span', { class: 'g-rival-name' }, icon(rid), h('span', null, j === hI ? `${SHORT[rid]} (itself)` : SHORT[rid]))),
        h('td', null, strips(f.coop[hI][j], f.coop[j][hI])),
        h('td', null, lineSvg),
        h('td', { class: 'g-final' }, h('strong', null, `${a.toFixed(1)} : ${b.toFixed(1)}`), h('span', { class: `g-state g-${state}` }, h('span', { 'aria-hidden': 'true' }, `${glyph} `), state),
          h('span', { class: 'visually-hidden' }, `. ${SHORT[IDS[hI]]} against ${SHORT[rid]} over ${R} rounds: ${a.toFixed(2)} to ${b.toFixed(2)} points per round. Both cooperated in ${pct(f.cc[hI][j])}% of rounds and both defected in ${pct(f.dd[hI][j])}%.`)));
    });
    duelHead.textContent = R === 1 ? 'Moves (top: chosen, bottom: rival)' : `Moves, round 1 to ${R.toLocaleString('en')} (top: chosen, bottom: rival)`;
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
    const worst = stats.slice().sort((a, b) => b.dd - a.dd)[0], best = stats[0], s0 = sc();
    const foggy = (s0.executionNoise ?? 0) + (s0.perceptionError ?? 0) > 0;
    feudTake.replaceChildren(h('strong', null, `${SHORT[worst.id]} ends up in feud ${pct(worst.dd)}% of the time`), ` and ${SHORT[best.id]} keeps the peace ${pct(best.cc)}% of the time. `,
      foggy ? 'A feud can start with one accident or one misread signal: a strategy that never forgives, or that answers every slight in kind, cannot always find its way back.' : 'Without accidents or misreading, feuds only start when a strategy defects on purpose.');
  }

  // ---- the first graphic's sentence ----
  function drawTake() {
    const c = cur, s0 = sc(), fin = c.hist[GENERATIONS], top = c.champion, second = c.order[1];
    const [fam, famShare] = topFamily(c);
    if (c.clear) {
      const gone = c.order.filter((i) => fin[i] < 0.03).map((i) => SHORT[IDS[i]]);
      evoTake.replaceChildren(h('strong', null, `${SHORT[IDS[top]]} wins`), ` and holds ${pct(fin[top])}% of the population after ${GENERATIONS} generations. ${s0.why}`, gone.length ? ` ${list(gone)} almost ${gone.length === 1 ? 'disappears' : 'disappear'}.` : '');
    } else {
      evoTake.replaceChildren(h('strong', null, `${FAMILY[fam].name} take over`), `: ${pct(famShare)}% of the population together (they ${FAMILY[fam].hint}), led by ${SHORT[IDS[top]]} (${pct(fin[top])}%) with ${SHORT[IDS[second]]} close behind (${pct(fin[second])}%). Aggressors are down to ${pct(c.families.aggressor ?? 0)}%. ${s0.why}`);
    }
    evoReal.replaceChildren(h('strong', null, 'In the real world: '), s0.example);
  }

  function setScenario(i) {
    st.sc = i; cur = contest(SCENARIOS[i]);
    const top = Math.max(...cur.hist.flat()); ymax = [0.25, 0.5, 0.75, 1].find((v) => top <= v - 0.02) ?? 1; drawAxis();
    tiles.forEach((t, k) => t.btn.setAttribute('aria-pressed', String(k === i)));
    fillTile(i); drawTake(); drawDuels(); drawFeud(); refreshChips();
    play(0);
  }
  function start() {
    setScenario(st.sc);
    const queue = SCENARIOS.map((_, i) => i).filter((i) => i !== st.sc);
    const next = () => { if (!queue.length) return; fillTile(queue.shift()); tileTimer = setTimeout(next, 20); };
    tileTimer = setTimeout(next, 60);
  }
  const halt = () => { stop(); clearTimeout(tileTimer); };

  const how = h('details', { class: 'g-how' }, h('summary', null, 'How this is simulated'),
    h('ul', null,
      h('li', null, `Every strategy plays every strategy, itself included, repeated 24 times and averaged: ${ROUNDS.toLocaleString('en')} rounds in most conditions, 2 where nobody expects to meet again. Each round both choose to cooperate or defect: both cooperate ${DEFAULT_PAYOFFS.R} points each, both defect ${DEFAULT_PAYOFFS.P} each, a lone defector ${DEFAULT_PAYOFFS.T} and the betrayed side ${DEFAULT_PAYOFFS.S}.`),
      h('li', null, 'An accident flips a move the player meant to make (5% of moves). A misreading means the other side sees the opposite of what really happened (5% of moves). A referee detects 90% of defections and takes 4 points from each. In an alliance, 40% of meetings are with a player of one\u2019s own kind.'),
      h('li', null, `The population contest starts with equal shares. Each generation a strategy grows in proportion to how well it scores against the current mix, and ${pct(NEWCOMERS)}% of every generation are newcomers who pick a strategy at random, so nobody disappears for good.`)),
    h('ul', { class: 'g-strategy-list' }, STRATEGIES.map((s) => h('li', null, icon(s.id), h('span', null, h('strong', null, SHORT[s.id]), ': ', s.description)))));

  const promptBox = h('textarea', { class: 'g-prompt', id: 'g-prompt', readonly: true, rows: '12', 'aria-label': 'Prompt to give to an AI assistant' }, PROMPT);
  const copyBtn = h('button', { class: 'btn btn-ghost', type: 'button', onclick: async () => {
    try { await navigator.clipboard.writeText(PROMPT); } catch { promptBox.select(); document.execCommand?.('copy'); }
    copyBtn.textContent = 'Copied'; setTimeout(() => { copyBtn.textContent = 'Copy the prompt'; }, 2000);
  } }, 'Copy the prompt');
  const submit = h('section', { class: 'panel g-panel g-submit', 'aria-labelledby': 'g-h4' }, h('h2', { id: 'g-h4' }, 'Think you have a better strategy?'),
    h('ol', { class: 'g-steps' },
      h('li', null, h('strong', null, 'Describe it.'), ' Copy the prompt, fill in your idea and give it to your AI assistant (or write the code yourself).'),
      h('li', null, h('strong', null, 'Test it.'), ' It adds one entry to ', h('code', null, 'site/js/game/engine.js'), ' and runs the same seven worlds against it.'),
      h('li', null, h('strong', null, 'Send it.'), ' Open a pull request on GitHub.')),
    promptBox,
    h('div', { class: 'g-controls' }, copyBtn,
      h('a', { class: 'btn', href: `${REPO}/compare`, target: '_blank', rel: 'noopener noreferrer' }, 'Open a pull request on GitHub'),
      h('a', { class: 'btn btn-ghost', href: `${REPO}/blob/main/docs/ADD_A_STRATEGY.md`, target: '_blank', rel: 'noopener noreferrer' }, 'Read the guide')));

  const page = h('div', { class: 'game' },
    h('h1', { id: 'page-title', class: 'visually-hidden', tabindex: '-1' }, 'Game Lab: which strategy wins in which kind of world?'),
    h('p', { class: 'g-badge' }, h('span', { 'aria-hidden': 'true' }, '\u25B2 '), 'SIMULATION ONLY: teaching models, not evidence about any real country.'),
    tileGroup,
    h('div', { class: 'g-key g-fam-key', 'aria-hidden': 'true' }, Object.entries(FAMILY).map(([k, f]) => h('span', null, h('i', { class: `g-fam-sw g-fam-${k}` }), `${f.name}: ${f.hint}`))),
    h('section', { class: 'panel g-panel', 'aria-labelledby': 'g-h1' }, h('h2', { id: 'g-h1' }, 'Who takes over'),
      h('div', { class: 'g-evo-grid' }, evoSvg, rankList),
      h('div', { class: 'g-scrub' }, playBtn, gen, genOut), evoTake, evoReal),
    h('section', { class: 'panel g-panel', 'aria-labelledby': 'g-h2' },
      h('div', { class: 'g-head' }, h('h2', { id: 'g-h2' }, 'The winner against every rival'), chips),
      h('div', { class: 'table-wrap', tabindex: '0' }, h('table', { class: 'g-duels' },
        h('caption', { class: 'visually-hidden' }, 'The chosen strategy against each strategy: who cooperated when, how the average score built up, and the final average score per round.'),
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Rival'), duelHead, h('th', { scope: 'col' }, 'Average score so far (log scale)'), h('th', { scope: 'col' }, 'Final'))),
        duelBody)),
      h('div', { class: 'g-key', 'aria-hidden': 'true' }, h('span', null, h('i', { class: 'k-coop' }), 'cooperates'), h('span', null, h('i', { class: 'k-defect' }), 'defects'), h('span', null, h('i', { class: 'k-mixed' }), 'faded: mixed'),
        h('span', null, h('i', { class: 'k-line' }), 'thick line: chosen; thin dashed: rival'), h('span', null, 'dotted lines: 3 = lasting peace, 1 = lasting feud')),
      duelTake),
    h('section', { class: 'panel g-panel', 'aria-labelledby': 'g-h3' },
      h('div', { class: 'g-head' }, h('h2', { id: 'g-h3' }, 'Peace or feud'),
        h('div', { class: 'g-key', 'aria-hidden': 'true' }, h('span', null, h('i', { class: 'k-coop' }), 'both cooperate'), h('span', null, h('i', { class: 'k-one' }), 'one side exploits'), h('span', null, h('i', { class: 'k-defect' }), 'both defect'))),
      feudList, feudTake),
    submit,
    how,
    h('p', { class: 'muted small' }, 'Why this matters for real countries: ', h('a', { href: '#/ideas' }, 'the ideas behind the scoreboard'), ' \u00B7 ', h('a', { href: '#/what-if' }, 'the what-if scenarios on real country pairs')),
    say);
  syncBtn();
  page.__start = start; page.__stop = halt;
  return page;
}

// Called by the router once the page is in the document. The long contests are computed here, after the page frame has been painted.
export function afterRender(main) {
  const page = main?.querySelector?.('.game');
  if (!page) return;
  const t = setTimeout(() => page.__start?.(), 30);
  const stopWatch = new MutationObserver(() => { if (!document.body.contains(page)) { clearTimeout(t); stopWatch.disconnect(); page.__stop?.(); } });
  stopWatch.observe(document.body, { childList: true, subtree: true });
}
