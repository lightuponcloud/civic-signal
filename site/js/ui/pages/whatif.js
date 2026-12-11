// What if? Pick two countries, see how each side has actually reacted in the real record, then replay the next 52 weeks with one side
// (or both) using a different strategy. A scenario model of media-coded behaviour, not a forecast.
import { h, svg } from '../dom.js';
import { liveOnce, dyadsOnce } from '../data.js';
import { stateBox } from '../components.js';
import { STRATEGIES, strategy, measuredVec, simulate, strategyGrid, compare, modelCheck, lowData } from '../../lib/whatif.js';

const WEEKS = 52;
const COLORS = ['#5ce1ff', '#ffc861', '#b9a3ff', '#ff6fb1'];       // both cooperating, only A, only B, both in conflict
const TOUR = [['measured', 'tit_for_tat'], ['tit_for_tat', 'measured'], ['measured', 'generous_tit_for_tat'], ['generous_tit_for_tat', 'measured'], ['measured', 'always_cooperate'], ['always_defect', 'measured'], ['generous_tit_for_tat', 'generous_tit_for_tat'], ['win_stay_lose_shift', 'win_stay_lose_shift']];
const reduced = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const f1 = (x) => (Math.round(x * 10) / 10).toFixed(1).replace(/\.0$/, '');
const pct = (x) => `${Math.round(x * 100)}%`;
const swapState = (s) => [0, 2, 1, 3][s];

// Orients a stored pair so that `first` is side A.
function orient(pair, calibKey, first) {
  const c = pair[calibKey];
  if (!c) return null;
  if (pair.a === first) return { ...c };
  return { ...c, sideA: c.sideB, sideB: c.sideA, observed: [c.observed[0], c.observed[2], c.observed[1], c.observed[3]], last: { ...c.last, state: swapState(c.last.state) } };
}

export async function render(_s, params = {}) {
  let live, dy;
  try { [live, dy] = await Promise.all([liveOnce(), dyadsOnce()]); } catch (e) {
    return h('div', null, h('h1', { id: 'page-title', tabindex: '-1' }, 'What if one side changed its strategy?'), stateBox('error', 'The data could not be loaded.', e.message));
  }
  const names = Object.fromEntries(live.kpis.countries.map((c) => [c.code, c.name]));
  const nm = (c) => names[c] ?? c;
  const pairs = dy.pairs;
  const partners = (code) => pairs.filter((p) => p.a === code || p.b === code).map((p) => (p.a === code ? p.b : p.a));
  const allCodes = [...new Set(pairs.flatMap((p) => [p.a, p.b]))].sort((x, y) => nm(x).localeCompare(nm(y)));
  const find = (x, y) => pairs.find((p) => (p.a === x && p.b === y) || (p.a === y && p.b === x));
  const hasRU = !!find('RUS', 'UKR');
  const st = { a: params.a && allCodes.includes(params.a) ? params.a : hasRU ? 'RUS' : allCodes[0], b: params.b ?? (hasRU ? 'UKR' : null), calib: 'recent', sa: 'measured', sb: 'measured', tour: !reduced(), tourIdx: 0 };
  if (!find(st.a, st.b)) st.b = partners(st.a)[0];
  let timer = 0, anim = 0;

  const host = h('div', { class: 'wi' });
  const stopTour = () => { st.tour = false; clearTimeout(timer); };
  function setPair(a, b) { st.a = a; st.b = find(a, b) ? b : partners(a)[0]; st.sa = st.sb = 'measured'; st.calib = find(st.a, st.b).recent ? 'recent' : 'all'; draw(); }

  function chips(side, label) {
    const group = h('div', { class: 'g-chips', role: 'group', 'aria-label': label });
    for (const s of STRATEGIES) {
      group.append(h('button', { type: 'button', class: 'g-chip', 'data-fk': `chip-${side}-${s.id}`, 'aria-pressed': String(st[side] === s.id), title: s.blurb, onclick: () => { stopTour(); st[side] = s.id; draw(); } }, s.label));
    }
    return group;
  }

  function area(perWeek, base, upto, a, b) {
    const w = 760, ht = 300, ml = 46, mb = 34, mt = 10, mr = 10;
    const sx = (t) => ml + (t / WEEKS) * (w - ml - mr), sy = (v) => ht - mb - v * (ht - mb - mt);
    const root = svg('svg', { viewBox: `0 0 ${w} ${ht}`, class: 'kchart wi-area', role: 'img', 'aria-label': `Share of simulated futures in each state, week by week over the next ${WEEKS} weeks` });
    [0, 0.5, 1].forEach((v) => root.append(svg('line', { x1: ml, x2: w - mr, y1: sy(v), y2: sy(v), class: 'kc-grid' }), svg('text', { x: ml - 6, y: sy(v) + 4, class: 'kc-label', 'text-anchor': 'end' }, `${v * 100}%`)));
    [0, 13, 26, 39, 52].forEach((t) => root.append(svg('text', { x: sx(t), y: ht - 10, class: 'kc-label', 'text-anchor': t === 52 ? 'end' : t === 0 ? 'start' : 'middle' }, t === 0 ? 'now' : `+${t} weeks`)));
    for (let k = 0; k < 4; k++) {
      let top = '', bot = '';
      for (let t = 0; t <= upto; t++) {
        const below = perWeek[t].slice(0, k).reduce((x, y) => x + y, 0), up = below + perWeek[t][k];
        top += `${t ? 'L' : 'M'}${sx(t).toFixed(1)},${sy(up).toFixed(1)}`; bot = `L${sx(t).toFixed(1)},${sy(below).toFixed(1)}` + bot;
      }
      root.append(svg('path', { d: top + bot + 'Z', fill: COLORS[k], 'fill-opacity': '0.8', stroke: '#04070d', 'stroke-width': '0.6' }));
    }
    let line = '';
    for (let t = 0; t <= upto; t++) line += `${t ? 'L' : 'M'}${sx(t).toFixed(1)},${sy(1 - base[t][3]).toFixed(1)}`;
    root.append(svg('path', { d: line, fill: 'none', stroke: '#fff', 'stroke-width': '2', 'stroke-dasharray': '6 5' }));
    return root;
  }

  function tile(label, bv, sv, lo, hi, unit, lowerBetter) {
    const diff = sv - bv, good = Math.abs(diff) < 0.5 ? 'neutral' : (diff < 0) === lowerBetter ? 'good' : 'warn';
    const mx = Math.max(bv, sv, hi, 1);
    return h('div', { class: 'wi-tile' }, h('span', { class: 'stat-label' }, label),
      h('span', { class: 'wi-big' }, `${unit === '%' ? pct(sv) : f1(sv)}`, h('small', null, unit === '%' ? '' : ` of ${WEEKS}`)),
      h('span', { class: `stat-delta tone-${good}` }, h('span', { 'aria-hidden': 'true' }, diff === 0 ? '\u25B6 ' : diff > 0 ? '\u25B2 ' : '\u25BC '), `${unit === '%' ? pct(bv) : f1(bv)} if nothing changes`),
      h('span', { class: 'muted small' }, unit === '%' ? '' : `80% range ${f1(lo)} to ${f1(hi)}`),
      svg('svg', { class: 'wi-bar', viewBox: '0 0 100 14', 'aria-hidden': 'true' }, svg('rect', { x: 0, y: 1, width: 100 * (bv / mx), height: 4, fill: '#a9bbd0' }), svg('rect', { x: 0, y: 8, width: 100 * (sv / mx), height: 5, fill: '#5ce1ff' })));
  }

  function headline(A, B, cmp, base, scen) {
    const who = (side, id) => `${nm(side)} ${id === 'measured' ? 'keeps reacting as it has' : `plays ${strategy(id).label.toLowerCase()}`}`;
    const set = st.sa !== 'measured' || st.sb !== 'measured';
    if (!set) return `With both sides reacting as they have, the model expects ${nm(A)} and ${nm(B)} to spend about ${f1(base.states[3].mean)} of the next ${WEEKS} weeks in mutual conflict and ${f1(base.states[0].mean)} in mutual cooperation.`;
    const eff = { 'helps clearly': 'This clearly helps', 'helps a little': 'This helps a little', 'barely changes': 'This barely changes the picture', 'makes things worse': 'This makes things clearly worse', 'worsens a little': 'This worsens things a little', 'turns conflict into one-sided cooperation': 'This ends the mutual conflict only by having one side give while the other does not answer' }[cmp.verdict];
    return `If ${who(A, st.sa)} and ${who(B, st.sb)}: ${eff}. Mutual conflict goes from ${f1(base.states[3].mean)} to ${f1(scen.states[3].mean)} weeks of ${WEEKS}; mutual cooperation from ${f1(base.states[0].mean)} to ${f1(scen.states[0].mean)}.`;
  }

  function draw() {
    clearInterval(anim);
    const fk = document.activeElement?.getAttribute?.('data-fk') ?? document.activeElement?.id ?? null;
    const pair = find(st.a, st.b), A = st.a, B = st.b;
    const calib = orient(pair, st.calib, A) ?? orient(pair, 'all', A);
    const other = orient(pair, st.calib === 'recent' ? 'all' : 'recent', A);
    const o = { sideA: calib.sideA, sideB: calib.sideB, start: calib.last.state, weeks: WEEKS, runs: 1500, seed: 11 };
    const base = simulate(o), scen = simulate({ ...o, stratA: st.sa, stratB: st.sb });
    const cmp = compare(base, scen);
    let sens = null;
    if (other) { const oo = { sideA: other.sideA, sideB: other.sideB, start: calib.last.state, weeks: WEEKS, runs: 1500, seed: 11 }; const b2 = simulate(oo), s2 = simulate({ ...oo, stratA: st.sa, stratB: st.sb }); sens = { cmp: compare(b2, s2), base: b2, scen: s2 }; }
    const grid = strategyGrid({ sideA: calib.sideA, sideB: calib.sideB, start: calib.last.state, weeks: WEEKS });
    const mc = modelCheck(calib);
    const names4 = ['both cooperating', `only ${nm(A)} cooperating`, `only ${nm(B)} cooperating`, 'both in conflict'];
    const verdictTone = { 'helps clearly': 'good', 'helps a little': 'good', 'barely changes': 'neutral', 'makes things worse': 'warn', 'worsens a little': 'warn', 'turns conflict into one-sided cooperation': 'warn' }[cmp.verdict];

    const pairSel = h('div', { class: 'wi-pair' },
      h('div', { class: 'field' }, h('label', { for: 'wi-a' }, 'Side A'), h('select', { id: 'wi-a', onchange: (e) => { stopTour(); setPair(e.target.value, B); } }, allCodes.map((c) => h('option', { value: c, selected: c === A }, nm(c))))),
      h('button', { type: 'button', class: 'btn btn-ghost wi-swap', 'aria-label': 'Swap sides', onclick: () => { stopTour(); const sa = st.sa; st.a = B; st.b = A; st.sa = st.sb; st.sb = sa; draw(); } }, '\u21C5'),
      h('div', { class: 'field' }, h('label', { for: 'wi-b' }, 'Side B'), h('select', { id: 'wi-b', onchange: (e) => { stopTour(); setPair(A, e.target.value); } }, partners(A).sort((x, y) => nm(x).localeCompare(nm(y))).map((c) => h('option', { value: c, selected: c === B }, nm(c))))),
      h('div', { class: 'field' }, h('span', { class: 'wi-lab' }, 'Learn each side\u2019s reactions from'),
        h('div', { class: 'tabs' }, h('ul', null, [['recent', 'the last 3 years'], ['all', 'everything since 2013']].map(([k, l]) => h('li', null, h('a', { href: '#/what-if', 'data-fk': `calib-${k}`, 'aria-current': st.calib === k ? 'page' : false, onclick: (e) => { e.preventDefault(); if (pair[k]) { stopTour(); st.calib = k; draw(); } } }, l)))))),
      h('button', { type: 'button', class: 'btn', 'data-fk': 'tour', onclick: () => { if (st.tour) { stopTour(); draw(); } else { st.tour = true; st.tourIdx = 0; draw(); } } }, st.tour ? '\u275A\u275A Stop auto-explore' : '\u25B6 Auto-explore'));

    const banner = h('section', { class: 'panel wi-banner', 'aria-labelledby': 'wi-h2', 'aria-live': 'polite' },
      h('p', { class: 'eyebrow' }, `Right now \u00B7 week ending ${calib.last.weekEnd}: ${names4[calib.last.state]}`),
      h('h2', { id: 'wi-h2' }, 'What the model expects over the next year'),
      h('p', { class: 'wi-headline' }, headline(A, B, cmp, base, scen)),
      h('p', { class: 'muted' }, `In the record the model learned from (${calib.weeks} weeks since ${calib.from}), ${nm(A)} and ${nm(B)} spent ${pct(calib.observed[3])} of weeks in mutual conflict and ${pct(calib.observed[0])} in mutual cooperation.`),
      h('p', null, h('span', { class: `chip chip-${verdictTone === 'good' ? 'good' : verdictTone === 'warn' ? 'warn' : 'neutral'}` }, st.sa === 'measured' && st.sb === 'measured' ? 'baseline' : cmp.verdict), ' ', h('span', { class: 'muted small' }, 'Scenario model, not a forecast. The 80% ranges include how little real data some reactions rest on.')),
      h('div', { class: 'wi-tiles' }, tile('Weeks of mutual conflict', base.states[3].mean, scen.states[3].mean, scen.states[3].lo, scen.states[3].hi, 'w', true),
        tile('Weeks of mutual cooperation', base.states[0].mean, scen.states[0].mean, scen.states[0].lo, scen.states[0].hi, 'w', false),
        tile('Chance of a real thaw (4 cooperative weeks in a row)', base.thaw, scen.thaw, 0, 0, '%', false)),
      sens ? h('p', { class: 'muted small' }, `Cross-check: learning the reactions from ${st.calib === 'recent' ? 'the whole record since 2013' : 'the last 3 years only'} gives conflict ${f1(sens.base.states[3].mean)} \u2192 ${f1(sens.scen.states[3].mean)} weeks and a verdict of "${sens.cmp.verdict}".`) : null);

    const timeline = h('section', { class: 'panel', 'aria-labelledby': 'wi-h3' }, h('h2', { id: 'wi-h3' }, 'Week by week'),
      h('div', { class: 'wi-area-host' }),
      h('ul', { class: 'g-legend' }, names4.map((n, k) => h('li', null, svg('svg', { class: 'g-sw', viewBox: '0 0 10 10', width: '12', height: '12', 'aria-hidden': 'true' }, svg('rect', { width: 10, height: 10, rx: 2, fill: COLORS[k] })), ` ${n}`)), h('li', null, svg('svg', { class: 'g-sw', viewBox: '0 0 18 10', width: '18', height: '12', 'aria-hidden': 'true' }, svg('line', { x1: 0, x2: 18, y1: 5, y2: 5, stroke: '#fff', 'stroke-width': 2, 'stroke-dasharray': '4 3' })), ' mutual conflict starts above this line if nothing changes')),
      h('p', { class: 'muted small' }, 'Each column is 1,500 simulated years run from where the pair is now; colours show the share of them in each state that week.'));
    const host2 = timeline.querySelector('.wi-area-host');
    const paint = (upto) => host2.replaceChildren(area(scen.perWeek, base.perWeek, upto, A, B));
    if (reduced()) paint(WEEKS); else { const t0 = performance.now(); paint(0); anim = setInterval(() => { const p = Math.min(1, (performance.now() - t0) / 1100); paint(Math.round(p * WEEKS)); if (p >= 1) clearInterval(anim); }, 30); }

    const bars = (side, label) => h('div', { class: 'wi-bars' }, h('h3', null, label),
      h('ul', null, STRATEGIES.map((s, i) => {
        const v = side === 'a' ? grid[i][0].dd : grid[0][i].dd, on = st[side === 'a' ? 'sa' : 'sb'] === s.id;
        return h('li', null, h('button', { type: 'button', class: `wi-bar-row${on ? ' on' : ''}`, 'data-fk': `bar-${side}-${s.id}`, 'aria-pressed': String(on), onclick: () => { stopTour(); st[side === 'a' ? 'sa' : 'sb'] = s.id; draw(); } },
          h('span', { class: 'wi-bar-name' }, s.label), svg('svg', { viewBox: '0 0 100 8', class: 'wi-bar-svg', 'aria-hidden': 'true', preserveAspectRatio: 'none' }, svg('rect', { x: 0, y: 0, width: 100, height: 8, fill: 'rgba(110,190,255,.12)' }), svg('rect', { x: 0, y: 0, width: Math.max(0.5, 100 * v / WEEKS), height: 8, fill: s.id === 'measured' ? '#a9bbd0' : '#ff6fb1' })), h('span', { class: 'wi-bar-val' }, f1(v))));
      })));
    const map = h('div', { class: 'table-wrap wi-map', tabindex: '0' }, h('table', null, h('caption', null, `Weeks of mutual conflict out of ${WEEKS}, for every combination of strategies (rows: ${nm(A)}, columns: ${nm(B)}). Darker means more conflict. Click a cell to run it.`),
      h('thead', null, h('tr', null, h('th', { scope: 'col' }, h('span', { class: 'visually-hidden' }, 'Strategy'), h('span', { 'aria-hidden': 'true' }, '\u2193 A \u00B7 B \u2192')), STRATEGIES.map((s) => h('th', { scope: 'col' }, s.label)))),
      h('tbody', null, STRATEGIES.map((sa, i) => h('tr', null, h('th', { scope: 'row' }, sa.label), STRATEGIES.map((sb, j) => {
        const v = grid[i][j].dd, k = Math.min(4, Math.floor(v / (WEEKS / 5)));
        return h('td', { class: `wi-cell wi-c${k}${st.sa === sa.id && st.sb === sb.id ? ' on' : ''}` }, h('button', { type: 'button', 'data-fk': `cell-${i}-${j}`, 'aria-label': `${nm(A)} ${sa.label}, ${nm(B)} ${sb.label}: ${f1(v)} weeks of mutual conflict`, onclick: () => { stopTour(); st.sa = sa.id; st.sb = sb.id; draw(); } }, f1(v)));
      }))))));
    const explore = h('section', { class: 'panel', 'aria-labelledby': 'wi-h4' }, h('h2', { id: 'wi-h4' }, 'Every strategy at a glance'),
      h('div', { class: 'wi-two' }, bars('a', `If only ${nm(A)} changed (${nm(B)} reacts as measured): weeks of mutual conflict`), bars('b', `If only ${nm(B)} changed (${nm(A)} reacts as measured): weeks of mutual conflict`)), map);

    const rows = [0, 1, 2, 3].map((k) => {
      const a = calib.sideA, b = calib.sideB, ma = measuredVec(a)[k], mb = measuredVec(b)[k], la = lowData(a)[k], lb = lowData(b)[k];
      const lastWeek = ['both cooperated', `only ${nm(A)} cooperated`, `only ${nm(B)} cooperated`, 'neither cooperated'][k];
      const cell = (m, n, low, who) => `${pct(m)} (${n} week${n === 1 ? '' : 's'} observed${low ? ', thin data' : ''})`;
      return h('tr', null, h('th', { scope: 'row' }, `Last week ${lastWeek}`), h('td', null, cell(ma, calib.sideA.n[k], la, A)), h('td', null, cell(measuredVec(b)[[0, 2, 1, 3][k]], calib.sideB.n[[0, 2, 1, 3][k]], lowData(b)[[0, 2, 1, 3][k]], B)));
    });
    const how = h('section', { class: 'panel', 'aria-labelledby': 'wi-h5' }, h('h2', { id: 'wi-h5' }, 'How each side has reacted, and how well the model fits'),
      h('div', { class: 'table-wrap', tabindex: '0' }, h('table', null, h('caption', null, `Chance of a cooperative week next, learned from ${calib.weeks} weeks since ${calib.from}`),
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'After'), h('th', { scope: 'col' }, `${nm(A)} cooperates next week`), h('th', { scope: 'col' }, `${nm(B)} cooperates next week`))), h('tbody', null, rows))),
      h('p', null, `Model check: simulated over a long time, the fitted model spends ${[0, 1, 2, 3].map((k) => `${pct(mc.model[k])}`).join(' / ')} of weeks in (${names4.join(' / ')}); the record shows ${mc.observed.map((x) => pct(x)).join(' / ')}. Difference: ${f1(mc.error * 100)} percentage points.`),
      h('ul', null, h('li', null, `A "cooperative week" means the average friendliness of what a side did toward the other was above zero. Everything else is a week of conflict.`),
        h('li', null, 'The model assumes the other side keeps reacting the way it has. If a leader or a situation changes, the real response can differ. That is exactly what the ranges and the cross-check are for.'),
        h('li', null, 'Rarely seen situations (a side cooperating while the other did not) rest on a handful of weeks; where that is so, the table says "thin data" and the ranges widen.'),
        h('li', null, 'These are media-coded behavior, not battlefield facts or intentions. They say nothing about who is right.')),
      h('p', { class: 'muted small' }, 'New to strategies like tit-for-tat? Watch them play in the ', h('a', { href: '#/game-lab' }, 'Game Lab'), '.'));

    const tourBar = st.tour ? h('p', { class: 'wi-tour', role: 'status' }, h('span', { 'aria-hidden': 'true' }, '\u25CF '), `Auto-explore ${st.tourIdx + 1} of ${TOUR.length}: trying scenarios for you. Press any option to take over.`) : null;
    host.replaceChildren(
      h('header', { class: 'page-head' }, h('h1', { id: 'page-title', tabindex: '-1' }, 'What if one side changed its strategy?'),
        h('p', { class: 'lead' }, `We measure how ${nm(A)} and ${nm(B)} have actually reacted to each other in the news record, then replay the next ${WEEKS} weeks with a different strategy for one side.`)),
      h('section', { class: 'panel wi-controls', 'aria-label': 'Choose the countries and strategies' }, pairSel,
        h('div', { class: 'wi-strats' }, h('div', null, h('p', { class: 'wi-sub' }, `${nm(A)} plays`), chips('sa', `Strategy for ${nm(A)}`)), h('div', null, h('p', { class: 'wi-sub' }, `${nm(B)} plays`), chips('sb', `Strategy for ${nm(B)}`))), tourBar),
      h('div', { class: 'wi-top' }, banner, timeline), explore, how);
    if (fk) (host.querySelector(`[data-fk="${fk}"]`) ?? host.querySelector(`#${fk}`))?.focus({ preventScroll: true });
    if (st.tour) {
      clearTimeout(timer);
      timer = setTimeout(() => { if (!st.tour || !document.body.contains(host)) return; st.tourIdx = (st.tourIdx + 1) % TOUR.length; [st.sa, st.sb] = TOUR[st.tourIdx]; draw(); }, 6500);
    }
  }
  if (st.tour) { [st.sa, st.sb] = TOUR[0]; }
  draw();
  const watch = new MutationObserver(() => { if (!document.body.contains(host)) { clearTimeout(timer); clearInterval(anim); watch.disconnect(); } });
  queueMicrotask(() => watch.observe(document.body, { childList: true, subtree: true }));
  return host;
}
