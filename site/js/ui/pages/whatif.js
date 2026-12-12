// What if? Pick two countries and see, in pictures, what the next 52 weeks could look like if one side or both changed how they react.
// The model learns how each side has actually reacted to the other in the news record, then replays the next year. A scenario model of
// media-coded behaviour, not a forecast. Nothing switches or animates by itself: every scenario is drawn at once, side by side.
import { h, svg } from '../dom.js';
import { liveOnce, dyadsOnce } from '../data.js';
import { stateBox } from '../components.js';
import { measuredVec, simulate, modelCheck, lowData } from '../../lib/whatif.js';

const WEEKS = 52;
const STATE_COLORS = ['#5ce1ff', '#ffc861', '#b9a3ff', '#ff6fb1'];     // both cooperating, only A, only B, both in conflict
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
  const st = { a: params.a && allCodes.includes(params.a) ? params.a : hasRU ? 'RUS' : allCodes[0], b: params.b ?? (hasRU ? 'UKR' : null) };
  if (!find(st.a, st.b)) st.b = partners(st.a)[0];
  const host = h('div', { class: 'wi' });

  const rowBar = (value, lo, hi, base, color, max) => {
    const x = (v) => 3 + (Math.max(0, Math.min(max, v)) / max) * 194;
    return svg('svg', { class: 'wi-rbar', viewBox: '0 0 200 22', 'aria-hidden': 'true', focusable: 'false' },
      svg('rect', { x: 3, y: 4, width: 194, height: 14, rx: 3, class: 'wi-track' }),
      svg('rect', { x: 3, y: 4, width: Math.max(1.5, x(value) - 3).toFixed(1), height: 14, rx: 3, fill: color }),
      svg('line', { x1: x(lo).toFixed(1), x2: x(hi).toFixed(1), y1: 11, y2: 11, class: 'wi-whisker' }), svg('line', { x1: x(lo).toFixed(1), x2: x(lo).toFixed(1), y1: 7, y2: 15, class: 'wi-whisker' }), svg('line', { x1: x(hi).toFixed(1), x2: x(hi).toFixed(1), y1: 7, y2: 15, class: 'wi-whisker' }),
      svg('line', { x1: x(base).toFixed(1), x2: x(base).toFixed(1), y1: 0, y2: 22, class: 'wi-base' }));
  };

  function weekChart(series) {
    const w = 760, ht = 300, ml = 46, mr = 190, mt = 14, mb = 34;
    const sx = (t) => ml + (t / WEEKS) * (w - ml - mr), sy = (v) => ht - mb - v * (ht - mb - mt);
    const root = svg('svg', { viewBox: `0 0 ${w} ${ht}`, class: 'kchart wi-lines', role: 'img', 'aria-label': `Chance that the two are in mutual conflict, week by week for the next ${WEEKS} weeks, for ${series.length} scenarios. ${series.map((s) => `${s.label}: ${pct(s.values[WEEKS])} in the last week`).join('; ')}.` });
    [0, 0.25, 0.5, 0.75, 1].forEach((v) => root.append(svg('line', { x1: ml, x2: w - mr, y1: sy(v), y2: sy(v), class: 'kc-grid' }), svg('text', { x: ml - 6, y: sy(v) + 4, class: 'kc-label', 'text-anchor': 'end' }, `${v * 100}%`)));
    [0, 13, 26, 39, 52].forEach((t) => root.append(svg('text', { x: sx(t), y: ht - 10, class: 'kc-label', 'text-anchor': t === 52 ? 'end' : t === 0 ? 'start' : 'middle' }, t === 0 ? 'now' : `+${t} weeks`)));
    const ends = [];
    for (const s of series) {
      root.append(svg('polyline', { points: s.values.map((v, t) => `${sx(t).toFixed(1)},${sy(v).toFixed(1)}`).join(' '), fill: 'none', stroke: s.color, 'stroke-width': s.base ? 2.5 : 3.4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'stroke-dasharray': s.base ? '7 5' : null }));
      ends.push({ s, y: sy(s.values[WEEKS]) });
    }
    ends.sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 20) ends[i].y = ends[i - 1].y + 20;
    for (const e of ends) root.append(svg('text', { x: w - mr + 8, y: (e.y + 4).toFixed(1), class: 'wi-end', fill: e.s.color }, e.s.label));
    return root;
  }

  function draw() {
    const fk = document.activeElement?.id ?? null;
    const A = st.a, B = st.b, pair = find(A, B);
    const calib = orient(pair, pair.recent ? 'recent' : 'all', A) ?? orient(pair, 'all', A);
    const o = { sideA: calib.sideA, sideB: calib.sideB, start: calib.last.state, weeks: WEEKS, runs: 1500, seed: 11 };
    const SC = [
      { id: 'base', label: 'Nothing changes', sa: 'measured', sb: 'measured', color: '#eaf2fc', base: true },
      { id: 'a_forgive', label: `${nm(A)} forgives more`, sa: 'generous_tit_for_tat', sb: 'measured', color: '#7cf2b0' },
      { id: 'b_forgive', label: `${nm(B)} forgives more`, sa: 'measured', sb: 'generous_tit_for_tat', color: '#7cf2b0' },
      { id: 'both_forgive', label: 'Both forgive more', sa: 'generous_tit_for_tat', sb: 'generous_tit_for_tat', color: '#7cf2b0', line: true },
      { id: 'both_tft', label: 'Both answer in kind', sa: 'tit_for_tat', sb: 'tit_for_tat', color: '#ffc861', line: true },
      { id: 'a_hostile', label: `${nm(A)} turns hostile`, sa: 'always_defect', sb: 'measured', color: '#ff6fb1', line: true },
      { id: 'b_hostile', label: `${nm(B)} turns hostile`, sa: 'measured', sb: 'always_defect', color: '#ff6fb1' },
    ].map((s) => ({ ...s, res: simulate({ ...o, stratA: s.sa, stratB: s.sb }) }));
    const base = SC[0].res, by = Object.fromEntries(SC.map((s) => [s.id, s]));
    const mc = modelCheck(calib);
    const names4 = ['both cooperating', `only ${nm(A)} cooperating`, `only ${nm(B)} cooperating`, 'both in conflict'];

    // 1. the record
    const total = calib.observed.reduce((a, b) => a + b, 0) || 1;
    let acc = 0;
    const recordSvg = svg('svg', { class: 'wi-record', viewBox: '0 0 400 34', preserveAspectRatio: 'none', role: 'img', 'aria-label': `Share of weeks since ${calib.from} in each state: ${names4.map((n, k) => `${n} ${pct(calib.observed[k])}`).join(', ')}.` },
      calib.observed.map((v, k) => { const wd = (v / total) * 400, el = svg('rect', { x: acc.toFixed(2), y: 0, width: Math.max(0, wd).toFixed(2), height: 34, fill: STATE_COLORS[k] }); acc += wd; return el; }));
    const record = h('section', { class: 'panel', 'aria-labelledby': 'wi-h1' }, h('h2', { id: 'wi-h1' }, `How ${nm(A)} and ${nm(B)} have treated each other`),
      recordSvg,
      h('ul', { class: 'g-legend wi-legend' }, names4.map((n, k) => h('li', null, svg('svg', { class: 'g-sw', viewBox: '0 0 10 10', width: '12', height: '12', 'aria-hidden': 'true' }, svg('rect', { width: 10, height: 10, rx: 2, fill: STATE_COLORS[k] })), h('span', null, `${n} `, h('strong', null, pct(calib.observed[k])))))),
      h('p', { class: 'wi-take' }, `Share of the ${calib.weeks} weeks since ${calib.from}. Last week (ending ${calib.last.weekEnd}): `, h('strong', null, names4[calib.last.state]), '. A week counts as cooperative for a side when the average friendliness of what it did toward the other was above zero.'));

    // 2. the scenarios, all at once
    const rows = SC.map((s) => {
      const cf = s.res.states[3], cp = s.res.states[0];
      const delta = (v, b, goodWhenLower) => { const d = v - b; if (s.base || Math.abs(d) < 1) return null; const good = goodWhenLower ? d < 0 : d > 0; return h('span', { class: `wi-delta tone-${good ? 'good' : 'warn'}` }, `${d > 0 ? '+' : '\u2212'}${f1(Math.abs(d))}`); };
      return h('li', { class: `wi-row${s.base ? ' is-base' : ''}` },
        h('span', { class: 'wi-rlabel' }, h('i', { class: `wi-dot wi-c-${{ '#eaf2fc': 'white', '#7cf2b0': 'green', '#ffc861': 'amber', '#ff6fb1': 'pink' }[s.color]}` }), s.label),
        rowBar(cf.mean, cf.lo, cf.hi, base.states[3].mean, '#ff6fb1', WEEKS), h('span', { class: 'wi-rnum' }, f1(cf.mean), delta(cf.mean, base.states[3].mean, true)),
        rowBar(cp.mean, cp.lo, cp.hi, base.states[0].mean, '#5ce1ff', WEEKS), h('span', { class: 'wi-rnum' }, f1(cp.mean), delta(cp.mean, base.states[0].mean, false)),
        h('span', { class: 'visually-hidden' }, `${s.label}: ${f1(cf.mean)} weeks of mutual conflict (80% range ${f1(cf.lo)} to ${f1(cf.hi)}), ${f1(cp.mean)} weeks of mutual cooperation (80% range ${f1(cp.lo)} to ${f1(cp.hi)}).`));
    });
    
    const bf = by.both_forgive.res, ah = by.a_hostile.res, bt = by.both_tft.res;
    const scenarios = h('section', { class: 'panel', 'aria-labelledby': 'wi-h2' }, h('h2', { id: 'wi-h2' }, `The next ${WEEKS} weeks, if...`),
      h('div', { class: 'wi-cols', 'aria-hidden': 'true' }, h('span', null), h('span', { class: 'wi-cspan' }, `Weeks of mutual conflict (of ${WEEKS}): fewer is better`), h('span', { class: 'wi-cspan' }, `Weeks of mutual cooperation (of ${WEEKS}): more is better`)),
      h('ol', { class: 'wi-rows', 'aria-label': 'Scenarios compared with nothing changing' }, rows),
      h('div', { class: 'g-key', 'aria-hidden': 'true' }, h('span', null, h('i', { class: 'k-whisk' }), 'line: 80% of simulated years fall in this range'), h('span', null, h('i', { class: 'k-basel' }), 'dashed: nothing changes'), h('span', null, 'green/amber numbers: weeks gained or lost against that line')),
      h('p', { class: 'wi-take' }, h('strong', null, `If nothing changes, about ${f1(base.states[3].mean)} of the next ${WEEKS} weeks are mutual conflict. `),
        `If both sides forgave more: ${f1(bf.states[3].mean)}. If both answered in kind: ${f1(bt.states[3].mean)}. If ${nm(A)} turned hostile: ${f1(ah.states[3].mean)}. `, h('span', { class: 'muted' }, 'A scenario model, not a forecast.')));

    // 3. how fast
    const lineSeries = SC.filter((s) => s.base || s.line).map((s) => ({ label: s.label, color: s.color, base: s.base, values: s.res.perWeek.map((r) => r[3]) }));
    const wk = (res, t) => res.perWeek[t][3];
    const speed = h('section', { class: 'panel', 'aria-labelledby': 'wi-h3' }, h('h2', { id: 'wi-h3' }, 'How fast would it change? Chance of mutual conflict, week by week'),
      weekChart(lineSeries),
      h('p', { class: 'wi-take' }, `After 13 weeks the chance that the two are in mutual conflict is ${pct(wk(base, 13))} if nothing changes, ${pct(wk(bf, 13))} if both forgive more and ${pct(wk(ah, 13))} if ${nm(A)} turns hostile.`));

    // details: the numbers behind it
    const cell = (m, n, low) => `${pct(m)} (${n} week${n === 1 ? '' : 's'} observed${low ? ', thin data' : ''})`;
    const how = h('details', { class: 'panel wi-how' }, h('summary', null, 'How the model works and how far to trust it'),
      h('div', { class: 'table-wrap', tabindex: '0' }, h('table', null, h('caption', null, `Chance of a cooperative week next, learned from ${calib.weeks} weeks since ${calib.from}`),
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'After'), h('th', { scope: 'col' }, `${nm(A)} cooperates next week`), h('th', { scope: 'col' }, `${nm(B)} cooperates next week`))),
        h('tbody', null, [0, 1, 2, 3].map((k) => h('tr', null, h('th', { scope: 'row' }, `Last week ${['both cooperated', `only ${nm(A)} cooperated`, `only ${nm(B)} cooperated`, 'neither cooperated'][k]}`),
          h('td', null, cell(measuredVec(calib.sideA)[k], calib.sideA.n[k], lowData(calib.sideA)[k])), h('td', null, cell(measuredVec(calib.sideB)[[0, 2, 1, 3][k]], calib.sideB.n[[0, 2, 1, 3][k]], lowData(calib.sideB)[[0, 2, 1, 3][k]]))))))),
      h('p', null, `Model check: simulated over a long time, the fitted model spends ${[0, 1, 2, 3].map((k) => pct(mc.model[k])).join(' / ')} of weeks in (${names4.join(' / ')}); the record shows ${mc.observed.map(pct).join(' / ')}. Difference: ${f1(mc.error * 100)} percentage points.`),
      h('ul', null,
        h('li', null, 'The model assumes the other side keeps reacting the way it has. If a leader or a situation changes, the real response can differ. That is what the ranges are for.'),
        h('li', null, 'Forgives more means answering a hostile week with a cooperative one a third of the time; answers in kind means copying what the other side did last week; turns hostile means never cooperating again.'),
        h('li', null, 'Rarely seen situations (a side cooperating while the other did not) rest on a handful of weeks; the table marks them as thin data and the ranges widen.'),
        h('li', null, 'These are media-coded behaviours, not battlefield facts or intentions. They say nothing about who is right.')),
      h('p', { class: 'muted small' }, 'New to strategies like tit-for-tat? Watch them play in the ', h('a', { href: '#/game-lab' }, 'Game Lab'), '.'));

    const pick = h('div', { class: 'wi-pick' },
      h('div', { class: 'field' }, h('label', { for: 'wi-a' }, 'Country A'), h('select', { id: 'wi-a', onchange: (e) => { st.a = e.target.value; if (!find(st.a, st.b)) st.b = partners(st.a)[0]; draw(); } }, allCodes.map((c) => h('option', { value: c, selected: c === A }, nm(c))))),
      h('div', { class: 'field' }, h('label', { for: 'wi-b' }, 'Country B'), h('select', { id: 'wi-b', onchange: (e) => { st.b = e.target.value; draw(); } }, partners(A).sort((x, y) => nm(x).localeCompare(nm(y))).map((c) => h('option', { value: c, selected: c === B }, nm(c))))));

    host.replaceChildren(
      h('header', { class: 'page-head' }, h('h1', { id: 'page-title', tabindex: '-1' }, 'What if one side changed its strategy?'), pick),
      record, scenarios, speed, how);
    if (fk) host.querySelector(`#${fk}`)?.focus({ preventScroll: true });
  }
  draw();
  return host;
}
