// Game Lab: a small animated arena for the prisoner's dilemma. Two players choose to cooperate or defect, round after round.
// Everything runs by itself: choose a player or slide the chance of meeting again and the match replays at once, and a tournament of all
// strategies runs beside it. Simulation only: nothing here is evidence about any real country. Imports only game modules and the generic DOM helpers.
import { h, svg } from '../ui/dom.js';
import { STRATEGIES, DEFAULT_PAYOFFS, defaultScenario, playMatch, expectedMatrix, evolve, summarizeRun } from './engine.js';

const reduced = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const SHORT = { always_cooperate: 'Always cooperate', always_defect: 'Always defect', tit_for_tat: 'Tit-for-tat', generous_tit_for_tat: 'Generous tit-for-tat', grim_trigger: 'Grim trigger', win_stay_lose_shift: 'Win-stay, lose-shift', random: 'Random' };
const BLURB = {
  always_cooperate: 'Always plays nice, whatever happens.', always_defect: 'Always takes the quick win.', tit_for_tat: 'Starts nice, then copies the other side.',
  generous_tit_for_tat: 'Like tit-for-tat, but sometimes forgives.', grim_trigger: 'Nice until betrayed once, then never again.', win_stay_lose_shift: 'Repeats what worked, switches what did not.', random: 'Flips a coin every round.',
};
const COLORS = ['#5ce1ff', '#ff6fb1', '#ffc861', '#7cf2b0', '#b9a3ff', '#ff9d5c', '#9fb4ff'];
const ICON = {
  always_cooperate: 'M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 11c0 5.5-7 10-7 10z',
  always_defect: 'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z',
  tit_for_tat: 'M4 9h13M13 5l4 4-4 4M20 15H7M11 11l-4 4 4 4',
  generous_tit_for_tat: 'M4 8h12M12 4l4 4-4 4M20 14H8M12 10l-4 4 4 4M19 4v3M17.5 5.5h3',
  grim_trigger: 'M6 11V8a6 6 0 0 1 12 0v3M5 11h14v10H5zM12 15v3',
  win_stay_lose_shift: 'M20 8a8 8 0 0 0-14-3M4 4v4h4M4 16a8 8 0 0 0 14 3M20 20v-4h-4',
  random: 'M5 5h14v14H5zM9 9h.01M15 15h.01M9 15h.01M15 9h.01M12 12h.01',
};
const icon = (id) => svg('svg', { class: 'g-icon', viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' }, svg('path', { d: ICON[id] }));
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => 1 - Math.pow(1 - x, 3);

export function render() {
  const st = { a: 'tit_for_tat', b: 'always_defect', shadow: 0.9, mistakes: 0, seed: 7, run: null, k: 0, t: 0, playing: false, speed: 1 };
  const say = h('div', { class: 'visually-hidden', 'aria-live': 'polite' });
  const nameA = h('span', { class: 'g-name' }), nameB = h('span', { class: 'g-name' });
  const scoreA = h('span', { class: 'g-score g-sa' }, '0'), scoreB = h('span', { class: 'g-score g-sb' }, '0');
  const roundOut = h('span', { class: 'g-round' });
  const verdict = h('p', { class: 'g-verdict' }, 'Starting the match\u2026');
  const result = h('p', { class: 'g-result' });
  const canvas = h('canvas', { class: 'g-canvas', role: 'img', 'aria-label': 'Arena: two players choose to cooperate or defect each round. The scores above and the table below give the exact rounds.' });
  const ctx = canvas.getContext('2d');
  const playBtn = h('button', { class: 'btn', type: 'button' }, '\u275A\u275A Pause');
  const resetBtn = h('button', { class: 'btn btn-ghost', type: 'button' }, 'New match');
  const skipBtn = h('button', { class: 'btn btn-ghost', type: 'button' }, 'Show result');
  const speedSel = h('select', { id: 'g-speed', 'aria-label': 'Speed' }, [['1', 'Normal'], ['3', 'Fast'], ['10', 'Very fast']].map(([v, l]) => h('option', { value: v }, l)));
  const shadowOut = h('output', { for: 'g-shadow', class: 'g-out' }), mistakeOut = h('output', { for: 'g-mistakes', class: 'g-out' });
  const shadow = h('input', { id: 'g-shadow', type: 'range', min: '0', max: '95', step: '5', value: '90' });
  const mistakes = h('input', { id: 'g-mistakes', type: 'range', min: '0', max: '10', step: '1', value: '0' });
  const rowsBody = h('tbody');

  // ---- strategy pickers ----
  const pickers = {};
  function picker(which, title) {
    const group = h('div', { class: 'g-chips', role: 'group', 'aria-label': title });
    const refresh = () => group.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === st[which])));
    for (const s of STRATEGIES) group.append(h('button', { type: 'button', class: 'g-chip', 'data-id': s.id, 'aria-pressed': String(st[which] === s.id), title: BLURB[s.id], onclick: () => { st[which] = s.id; refresh(); newMatch(); } }, icon(s.id), h('span', null, SHORT[s.id])));
    pickers[which] = refresh;
    return h('div', { class: 'g-pick' }, h('h2', null, title), group);
  }

  // ---- match ----
  const expectedRounds = () => 1 / (1 - st.shadow);
  function updateScores() {
    const n = st.run.rounds.length, done = st.k >= n ? n : st.k;
    scoreA.textContent = String(done ? st.run.rounds[done - 1].cumulativeA : 0); scoreB.textContent = String(done ? st.run.rounds[done - 1].cumulativeB : 0);
    roundOut.textContent = st.k >= n ? `after ${n} round${n === 1 ? '' : 's'}` : `round ${Math.min(done + 1, n)} of ${n}`;
  }
  function newMatch() {
    st.seed = (st.seed * 1103515245 + 12345) >>> 0;
    st.run = playMatch(defaultScenario({ strategyA: st.a, strategyB: st.b, continuationProbability: st.shadow, executionNoise: st.mistakes, rounds: 200, seed: st.seed }), { now: '1970-01-01T00:00:00Z' });
    st.k = 0; st.t = 0; st.playing = !reduced(); playBtn.textContent = st.playing ? '\u275A\u275A Pause' : '\u25B6 Play';
    nameA.textContent = SHORT[st.a]; nameB.textContent = SHORT[st.b];
    verdict.textContent = 'Playing\u2026'; result.textContent = '';
    fillTable(); updateScores(); draw();
    if (reduced()) finish();
  }
  function fillTable() {
    rowsBody.replaceChildren(...st.run.rounds.map((r) => h('tr', null, h('td', null, String(r.round)), h('td', null, r.actualA === 'C' ? 'cooperate' : 'defect'), h('td', null, r.actualB === 'C' ? 'cooperate' : 'defect'), h('td', null, String(r.payoffA)), h('td', null, String(r.payoffB)), h('td', null, String(r.cumulativeA)), h('td', null, String(r.cumulativeB)))));
  }
  function finish() {
    st.k = st.run.rounds.length; st.t = 1; st.playing = false; playBtn.textContent = '\u25B6 Play again'; draw(); updateScores();
    const sm = summarizeRun(st.run), n = sm.rounds, A = st.run.totals.A, B = st.run.totals.B;
    const ideal = n * 2 * DEFAULT_PAYOFFS.R, got = A + B;
    const lead = A === B ? 'A tie.' : `${SHORT[A > B ? st.a : st.b]} wins by ${Math.abs(A - B)}.`;
    verdict.replaceChildren(h('strong', null, lead), ` Together they earned ${got} of the ${ideal} they could have shared by cooperating every round (${Math.round((got / ideal) * 100)}%).`);
    const why = sm.mutualCooperation > n / 2 ? 'Most rounds were mutual cooperation, which pays both sides steadily.' : sm.mutualDefection > n / 2 ? 'Most rounds were mutual defection: both sides were stuck taking the small payoff.' : 'The match mixed cooperation and defection.';
    const pureDefector = st.a === 'always_defect' || st.b === 'always_defect';
    const tip = st.shadow < 0.35 ? 'With so little chance of meeting again, grabbing the quick win is tempting.'
      : sm.mutualCooperation > n / 2 ? 'Both sides kept cooperating, which pays more over many rounds than trading betrayals.'
        : pureDefector && st.shadow > 0.6 ? 'A pure defector can win a single match by a little, yet it loses ground when it keeps meeting reciprocators: see the tournament.' : '';
    result.textContent = `${why} ${tip}`.trim();
    say.textContent = `${lead} ${SHORT[st.a]} ${A}, ${SHORT[st.b]} ${B}.`;
  }
  playBtn.addEventListener('click', () => {
    if (st.k >= st.run.rounds.length) newMatch();
    else { st.playing = !st.playing; playBtn.textContent = st.playing ? '\u275A\u275A Pause' : '\u25B6 Play'; if (reduced() && st.playing) finish(); }
  });
  resetBtn.addEventListener('click', newMatch);
  skipBtn.addEventListener('click', finish);
  speedSel.addEventListener('change', () => { st.speed = +speedSel.value; });
  const sync = () => {
    st.shadow = +shadow.value / 100; st.mistakes = +mistakes.value / 100;
    shadowOut.textContent = `${shadow.value}% \u2192 about ${expectedRounds().toFixed(expectedRounds() < 10 ? 1 : 0)} rounds on average`;
    mistakeOut.textContent = `${mistakes.value}% of moves slip`;
    shadow.setAttribute('aria-valuetext', shadowOut.textContent); mistakes.setAttribute('aria-valuetext', mistakeOut.textContent);
  };
  let evoDelay = 0, pairingsRan = false;
  const onSlider = () => { sync(); newMatch(); clearTimeout(evoDelay); evoDelay = setTimeout(() => { runEvolution(); if (pairingsRan) runPairings(); }, 450); };
  shadow.addEventListener('input', onSlider); mistakes.addEventListener('input', onSlider);

  // ---- arena drawing ----
  let W = 0, H = 0;
  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw();
  }
  function orb(x, y, r, coop, glow = 1) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.6);
    g.addColorStop(0, coop ? `rgba(92,225,255,${0.7 * glow})` : `rgba(255,111,177,${0.7 * glow})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 2.6, 0, 6.283); ctx.fill();
    ctx.fillStyle = coop ? '#bff4ff' : '#ffc4df'; ctx.beginPath();
    if (coop) ctx.arc(x, y, r, 0, 6.283);
    else for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, rr = i % 2 ? r * 0.62 : r * 1.25; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill();
  }
  function draw() {
    if (!W || !st.run) return;
    ctx.clearRect(0, 0, W, H);
    const ax = W * 0.12, bx = W * 0.88, cy = H * 0.46, cx = W / 2, R0 = Math.min(W * 0.5, H * 1.4) * 0.12;
    const rounds = st.run.rounds, n = rounds.length, k = Math.min(st.k, n - 1), cur = rounds[k], finished = st.k >= n;
    ctx.strokeStyle = 'rgba(110,190,255,.25)'; ctx.setLineDash([4, 8]); ctx.beginPath(); ctx.moveTo(cx, H * 0.06); ctx.lineTo(cx, H * 0.78); ctx.stroke(); ctx.setLineDash([]);
    [[ax, st.a, '#5ce1ff', 'A'], [bx, st.b, '#ffc861', 'B']].forEach(([x, id, col, who]) => {
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, cy, R0 * 1.25, 0, 6.283); ctx.stroke();
      ctx.fillStyle = 'rgba(8,17,29,.9)'; ctx.beginPath(); ctx.arc(x, cy, R0 * 1.2, 0, 6.283); ctx.fill();
      ctx.fillStyle = col; ctx.font = `700 ${Math.max(14, R0 * 0.8)}px ui-monospace, Consolas, monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(who, x, cy);
      ctx.font = `600 ${Math.max(11, Math.min(15, W / 48))}px system-ui, sans-serif`; ctx.fillStyle = '#eaf2fc'; ctx.textBaseline = 'alphabetic'; ctx.fillText(SHORT[id], x, cy - R0 * 1.55);
    });
    if (!finished || st.t > 0) {
      const t = finished ? 1 : st.t, travel = ease(clamp01(t / 0.45)), impact = clamp01((t - 0.45) / 0.3), after = clamp01((t - 0.55) / 0.45);
      const coopA = cur.actualA === 'C', coopB = cur.actualB === 'C';
      const xa = ax + (cx - 40 - ax) * travel, xb = bx - (bx - cx - 40) * travel;
      if (!finished && t < 0.6) { orb(xa, cy, R0 * 0.55, coopA); orb(xb, cy, R0 * 0.55, coopB); }
      if (impact > 0 && !finished) {
        const both = coopA && coopB, none = !coopA && !coopB;
        ctx.lineWidth = 3; ctx.strokeStyle = both ? `rgba(92,225,255,${1 - impact})` : none ? `rgba(255,111,177,${1 - impact})` : `rgba(255,200,97,${1 - impact})`;
        ctx.beginPath(); ctx.arc(cx, cy, 10 + impact * R0 * 3, 0, 6.283); ctx.stroke();
      }
      if (after > 0 && !finished) {
        ctx.font = `800 ${Math.max(18, R0 * 0.95)}px ui-monospace, Consolas, monospace`; ctx.textAlign = 'center';
        [[ax, cur.payoffA], [bx, cur.payoffB]].forEach(([x, p]) => {
          ctx.fillStyle = p >= 5 ? `rgba(255,200,97,${1 - after * 0.6})` : p >= 3 ? `rgba(124,242,176,${1 - after * 0.6})` : p >= 1 ? `rgba(255,111,177,${1 - after * 0.6})` : `rgba(169,187,208,${1 - after * 0.6})`;
          ctx.fillText(`+${p}`, x, cy + R0 * 2.4 - after * 18);
        });
      }
    }
    // history strip: one pip per finished round, cyan = cooperate, magenta = defect (top row A, bottom row B)
    const done = finished ? n : st.k, pip = Math.min(12, (W - 40) / Math.max(n, 1)), x0 = 20, shown = Math.min(done, Math.floor((W - 40) / pip));
    for (let i = 0; i < shown; i++) {
      const r = rounds[done - shown + i], rr = Math.max(1.8, pip * 0.34);
      ctx.fillStyle = r.actualA === 'C' ? '#5ce1ff' : '#ff6fb1'; ctx.beginPath(); ctx.arc(x0 + i * pip + pip / 2, H * 0.86, rr, 0, 6.283); ctx.fill();
      ctx.fillStyle = r.actualB === 'C' ? '#5ce1ff' : '#ff6fb1'; ctx.beginPath(); ctx.arc(x0 + i * pip + pip / 2, H * 0.86 + Math.max(8, pip * 0.85), rr, 0, 6.283); ctx.fill();
    }
  }
  let last = 0, loop = 0;
  function tick(now) {
    const dt = Math.min(64, now - last); last = now;
    if (st.playing && st.run) {
      st.t += (dt / 900) * st.speed;
      while (st.t >= 1 && st.k < st.run.rounds.length) { st.k++; st.t -= 1; }
      updateScores();
      if (st.k >= st.run.rounds.length) finish(); else draw();
    }
  }

  // ---- tournament ----
  const evoHost = h('div', { class: 'g-evo-chart' });
  const winner = h('p', { class: 'g-winner' }, 'Running the tournament\u2026');
  const evoText = h('p', { class: 'g-result' });
  const rank = h('ul', { class: 'g-rank' });
  const evoBtn = h('button', { class: 'btn btn-ghost', type: 'button' }, 'Run it again');
  let evoRaf = 0;
  function runEvolution() {
    clearInterval(evoRaf);
    const ids = STRATEGIES.map((s) => s.id);
    const hist = evolve(expectedMatrix(ids, { continuationProbability: st.shadow, executionNoise: st.mistakes, samples: 16 }), 70);
    const w = 900, hgt = 300, ml = 44, mb = 28, gens = hist.length - 1;
    const sx = (g) => ml + (g / gens) * (w - ml - 10), sy = (v) => hgt - mb - v * (hgt - mb - 12);
    const root = svg('svg', { viewBox: `0 0 ${w} ${hgt}`, class: 'g-evo', role: 'img', 'aria-label': 'Share of the population held by each strategy over 70 generations' });
    const paths = ids.map((id, i) => { const p = svg('path', { fill: COLORS[i], 'fill-opacity': '0.8', stroke: '#04070d', 'stroke-width': '1' }); root.append(p); return p; });
    [0, 0.5, 1].forEach((v) => root.append(svg('text', { x: ml - 8, y: sy(v) + 4, class: 'kc-label', 'text-anchor': 'end' }, `${v * 100}%`), svg('line', { x1: ml, x2: w - 10, y1: sy(v), y2: sy(v), class: 'kc-grid' })));
    root.append(svg('text', { x: ml, y: hgt - 6, class: 'kc-label' }, 'generation 0'), svg('text', { x: w - 10, y: hgt - 6, class: 'kc-label', 'text-anchor': 'end' }, `generation ${gens}`));
    const render = (upto) => {
      for (let i = 0; i < ids.length; i++) {
        let top = '', bot = '';
        for (let g = 0; g <= upto; g++) {
          const below = hist[g].slice(0, i).reduce((a, b) => a + b, 0), up = below + hist[g][i];
          top += `${g ? 'L' : 'M'}${sx(g).toFixed(1)},${sy(up).toFixed(1)}`; bot = `L${sx(g).toFixed(1)},${sy(below).toFixed(1)}` + bot;
        }
        paths[i].setAttribute('d', top + bot + 'Z');
      }
    };
    const fin = hist[gens];
    const order = ids.map((id, i) => ({ id, share: fin[i], c: COLORS[i] })).sort((x, y) => y.share - x.share);
    rank.replaceChildren(...order.map((o) => h('li', null, svg('svg', { class: 'g-sw', viewBox: '0 0 10 10', width: '12', height: '12', 'aria-hidden': 'true' }, svg('rect', { width: '10', height: '10', rx: '2', fill: o.c })),
      h('span', { class: 'g-rank-name' }, SHORT[o.id]), svg('svg', { class: 'g-rank-bar', viewBox: '0 0 100 8', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, svg('rect', { width: 100, height: 8, fill: 'rgba(110,190,255,.12)' }), svg('rect', { width: Math.max(0.6, o.share * 100), height: 8, fill: o.c })), h('strong', null, `${Math.round(o.share * 100)}%`))));
    evoHost.replaceChildren(root);
    const coop = ['tit_for_tat', 'generous_tit_for_tat', 'win_stay_lose_shift', 'grim_trigger', 'always_cooperate'].reduce((a, id) => a + fin[ids.indexOf(id)], 0), dfs = fin[ids.indexOf('always_defect')];
    winner.replaceChildren(h('strong', null, `${SHORT[order[0].id]} ${order[0].share >= 0.5 ? 'takes over' : 'leads'}`), ` with ${Math.round(order[0].share * 100)}% of the population after ${gens} generations.`);
    evoText.textContent = `Strategies that cooperate first hold ${Math.round(coop * 100)}% and Always defect holds ${Math.round(dfs * 100)}%. ${st.shadow < 0.35 ? 'With so little chance of meeting again, defection tends to win.' : st.shadow > 0.8 ? 'With a long shadow of the future, reciprocal strategies tend to take over.' : 'Slide the chance of meeting again to the extremes to see it flip.'}`;
    if (reduced()) { render(gens); return; }
    const t0 = performance.now();
    evoRaf = setInterval(() => { const p = clamp01((performance.now() - t0) / 3600); render(Math.round(p * gens)); if (p >= 1) clearInterval(evoRaf); }, 30);
  }
  evoBtn.addEventListener('click', runEvolution);

  // ---- every pairing at once: a compact league table, no animation ----
  const pairHost = h('div', { class: 'g-pairs-host' });
  const pairHead = h('p', { class: 'g-winner' }, 'Press the button to play every strategy against every other, all at once.');
  const pairBtn = h('button', { class: 'btn', type: 'button' }, 'Run all 49 pairings');
  function runPairings() {
    pairingsRan = true;
    const ids = STRATEGIES.map((s) => s.id);
    const m = expectedMatrix(ids, { continuationProbability: st.shadow, executionNoise: st.mistakes, samples: 24, seed: 3 });   // m[i][j]: average score per round of i against j
    const avg = m.map((row) => row.reduce((a, b) => a + b, 0) / row.length);
    const wins = m.map((row, i) => row.filter((v, j) => j !== i && v > m[j][i] + 0.005).length);
    const byAvg = ids.map((_, i) => i).sort((x, y) => avg[y] - avg[x]), byWins = ids.map((_, i) => i).sort((x, y) => wins[y] - wins[x] || avg[y] - avg[x]);
    const heat = (v) => `g-h${Math.min(4, Math.floor(v))}`;
    const cells = (i) => ids.map((_, j) => {
      const win = i !== j && m[i][j] > m[j][i] + 0.005, lose = i !== j && m[i][j] < m[j][i] - 0.005;
      return h('td', { class: `g-pcell ${heat(m[i][j])}` }, h('button', { type: 'button', class: win ? 'g-win' : '', 'aria-label': `${SHORT[ids[i]]} against ${SHORT[ids[j]]}: ${m[i][j].toFixed(2)} per round${win ? ', wins this pairing' : lose ? ', loses this pairing' : ''}. Press to watch this match.`,
        onclick: () => { st.a = ids[i]; st.b = ids[j]; pickers.a?.(); pickers.b?.(); newMatch(); document.getElementById('g-h2')?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' }); } }, m[i][j].toFixed(2), win ? h('span', { 'aria-hidden': 'true' }, ' \u25B2') : null));
    });
    const table = h('div', { class: 'table-wrap', tabindex: '0' }, h('table', { class: 'g-ptable' },
      h('caption', null, `Average score per round of the row strategy against the column strategy (most possible 5, mutual cooperation 3, mutual defection 1). \u25B2 marks a pairing the row strategy wins. Chance of meeting again ${Math.round(st.shadow * 100)}%, mistakes ${Math.round(st.mistakes * 100)}%. Press a cell to watch that match.`),
      h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Row vs column'), ids.map((id) => h('th', { scope: 'col' }, SHORT[id])), h('th', { scope: 'col' }, 'Average'), h('th', { scope: 'col' }, 'Pairings won'))),
      h('tbody', null, ids.map((id, i) => h('tr', null, h('th', { scope: 'row' }, SHORT[id]), cells(i), h('td', { class: 'g-avg' }, avg[i].toFixed(2)), h('td', { class: 'g-avg' }, `${wins[i]} of ${ids.length - 1}`))))));
    const best = byAvg[0], most = byWins[0];
    pairHead.replaceChildren(h('strong', null, `${SHORT[ids[best]]} earns the most overall`), ` (${avg[best].toFixed(2)} per round). ${best === most ? `It also wins the most head-to-head pairings (${wins[most]} of ${ids.length - 1}).` : `But ${SHORT[ids[most]]} wins the most head-to-head pairings (${wins[most]} of ${ids.length - 1}) and averages only ${avg[most].toFixed(2)}: beating each rival one-on-one is not the same as doing best overall.`}`);
    pairHost.replaceChildren(table);
    say.textContent = pairHead.textContent;
  }
  pairBtn.addEventListener('click', runPairings);

  sync();
  const page = h('div', { class: 'game' },
    h('header', { class: 'page-head' }, h('h1', { id: 'page-title', tabindex: '-1' }, 'Game Lab: the dilemma arena'),
      h('p', { class: 'lead' }, 'Two players each choose to cooperate or defect, round after round. Pick who plays and how likely they are to meet again; everything below replays by itself. ', h('a', { href: '#/what-if' }, 'Want the real thing? Try it on Russia and Ukraine.'))),
    h('p', { class: 'g-badge' }, h('span', { 'aria-hidden': 'true' }, '\u25B2 '), 'SIMULATION ONLY: teaching models, not evidence about any real country.'),
    h('section', { class: 'panel g-setup', 'aria-label': 'Choose the players' },
      h('div', { class: 'g-picks' }, picker('a', 'Player A'), picker('b', 'Player B')),
      h('div', { class: 'g-sliders' },
        h('div', { class: 'field' }, h('label', { for: 'g-shadow' }, 'Chance of meeting again (the shadow of the future)'), shadow, shadowOut),
        h('div', { class: 'field' }, h('label', { for: 'g-mistakes' }, 'Mistakes (moves that slip by accident)'), mistakes, mistakeOut))),
    h('div', { class: 'g-main' },
      h('section', { class: 'panel g-stage', 'aria-labelledby': 'g-h2' }, h('h2', { id: 'g-h2' }, 'The match'),
        h('div', { class: 'g-controls' }, playBtn, skipBtn, resetBtn, h('label', { class: 'g-speed', for: 'g-speed' }, 'Speed ', speedSel)),
        h('div', { class: 'g-board', 'aria-hidden': 'true' }, h('div', { class: 'g-side' }, nameA, scoreA), h('div', { class: 'g-mid' }, 'vs', roundOut), h('div', { class: 'g-side g-right' }, nameB, scoreB)),
        canvas, h('div', { class: 'g-legend-row', 'aria-hidden': 'true' }, h('span', null, h('i', { class: 'i-cyan' }), 'cooperate'), h('span', null, h('i', { class: 'i-mag' }), 'defect'), h('span', null, `both cooperate ${DEFAULT_PAYOFFS.R} each \u00B7 both defect ${DEFAULT_PAYOFFS.P} each \u00B7 lone defector ${DEFAULT_PAYOFFS.T}, betrayed ${DEFAULT_PAYOFFS.S}`)),
        verdict, result, say,
        h('details', null, h('summary', null, 'Show every round as a table'), h('div', { class: 'table-wrap', tabindex: '0' }, h('table', null, h('caption', null, 'Rounds of this match'), h('thead', null, h('tr', null, ['Round', 'A plays', 'B plays', 'A earns', 'B earns', 'A total', 'B total'].map((x) => h('th', { scope: 'col' }, x)))), rowsBody)))),
      h('section', { class: 'panel g-tour', 'aria-labelledby': 'g-h3' }, h('h2', { id: 'g-h3' }, 'Now let all seven compete'),
        h('p', { class: 'muted' }, 'Equal numbers at the start. Each generation, strategies that score better grow and the rest shrink. Uses the same two sliders.'),
        winner, evoHost, rank, evoText, h('div', { class: 'g-controls' }, evoBtn))),
    h('section', { class: 'panel g-pairs', 'aria-labelledby': 'g-h4' }, h('h2', { id: 'g-h4' }, 'Every pairing at once'),
      h('p', { class: 'muted' }, 'No animation: all 49 matches are played in one go with the same two sliders, and the result is one table.'),
      h('div', { class: 'g-controls' }, pairBtn), pairHead, pairHost),
    h('p', { class: 'muted small' }, 'Why this matters for real countries: ', h('a', { href: '#/ideas' }, 'the ideas behind the scoreboard'), ' \u00B7 ', h('a', { href: '#/what-if' }, 'the what-if scenarios')));
  queueMicrotask(() => {
    newMatch(); runEvolution();
    const ro = new ResizeObserver(resize); ro.observe(canvas);
    last = performance.now(); loop = setInterval(() => tick(performance.now()), 30);
    const stop = new MutationObserver(() => { if (!document.body.contains(canvas)) { clearInterval(loop); clearInterval(evoRaf); clearTimeout(evoDelay); ro.disconnect(); stop.disconnect(); } });
    stop.observe(document.body, { childList: true, subtree: true });
  });
  return page;
}
