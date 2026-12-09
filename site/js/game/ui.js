// Game Lab UI: a separate, simulation-only module. It imports no real-world schema, library or data.
import { h, clear, table } from '../ui/dom.js';
import { STRATEGIES, DEFAULT_PAYOFFS, defaultScenario, checkPayoffs, playMatch, summarizeRun, explainRun, tournament } from './engine.js';
import { GameScenario, SIM_DISCLAIMER } from './schema.js';
import { validate } from '../schemas/s.js';
import { loadSim, saveSim, clearSim } from './store.js';

const simBadge = () => h('span', { class: 'badge k-sim' }, h('span', { 'aria-hidden': 'true' }, '\u25B2 '), 'SIMULATION ONLY');

function numField(id, label, value, { min, max, step = 'any', help } = {}) {
  return h('div', { class: 'field' }, h('label', { for: id }, label), h('input', { id, type: 'number', value: String(value), min, max, step, inputmode: 'decimal', 'aria-describedby': help ? `${id}-help` : undefined }), help ? h('small', { id: `${id}-help`, class: 'muted' }, help) : null);
}

function chart(run) {
  const W = 560; const H = 220; const pad = 36;
  const n = run.rounds.length;
  const max = Math.max(1, ...run.rounds.flatMap((r) => [r.cumulativeA, r.cumulativeB]));
  const min = Math.min(0, ...run.rounds.flatMap((r) => [r.cumulativeA, r.cumulativeB]));
  const x = (i) => pad + (n === 1 ? 0 : (i / (n - 1)) * (W - 2 * pad));
  const y = (v) => H - pad - ((v - min) / (max - min || 1)) * (H - 2 * pad);
  const pts = (key) => run.rounds.map((r, i) => `${x(i).toFixed(1)},${y(r[key]).toFixed(1)}`).join(' ');
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('role', 'img'); svg.setAttribute('class', 'chart');
  svg.setAttribute('aria-labelledby', 'chart-title chart-desc');
  const mk = (tag, attrs, text) => { const e = document.createElementNS(ns, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text) e.textContent = text; return e; };
  svg.append(mk('title', { id: 'chart-title' }, 'Cumulative payoffs by round (simulation)'),
    mk('desc', { id: 'chart-desc' }, `Player A ends at ${run.totals.A}, Player B ends at ${run.totals.B} after ${n} rounds. Exact values are in the table below.`),
    mk('line', { x1: pad, y1: H - pad, x2: W - pad, y2: H - pad, class: 'axis' }), mk('line', { x1: pad, y1: pad, x2: pad, y2: H - pad, class: 'axis' }),
    mk('polyline', { points: pts('cumulativeA'), class: 'line-a', fill: 'none' }), mk('polyline', { points: pts('cumulativeB'), class: 'line-b', fill: 'none' }),
    mk('text', { x: pad, y: 14, class: 'axis-label' }, `Cumulative payoff (max ${max})`), mk('text', { x: W - pad, y: H - 8, class: 'axis-label', 'text-anchor': 'end' }, `Round 1 to ${n}`),
    mk('text', { x: W - pad - 4, y: 30, class: 'axis-label', 'text-anchor': 'end' }, 'A: solid line   B: dashed line'));
  return svg;
}

export function render() {
  let scn = defaultScenario();
  let lastRun = null;
  const saved = loadSim();

  const stratOptions = (sel) => STRATEGIES.map((s) => h('option', { value: s.id, selected: s.id === sel }, s.label));
  const form = h('form', { class: 'filters labgrid', 'aria-label': 'Game Lab assumptions', onsubmit: (e) => { e.preventDefault(); run(); } },
    h('fieldset', null, h('legend', null, 'Payoffs (simulation assumptions)'),
      numField('g-T', 'T - temptation (defect while other cooperates)', DEFAULT_PAYOFFS.T), numField('g-R', 'R - reward (both cooperate)', DEFAULT_PAYOFFS.R),
      numField('g-P', 'P - punishment (both defect)', DEFAULT_PAYOFFS.P), numField('g-S', 'S - sucker (cooperate while other defects)', DEFAULT_PAYOFFS.S)),
    h('fieldset', null, h('legend', null, 'Strategies (simplified models, not descriptions of real people)'),
      h('div', { class: 'field' }, h('label', { for: 'g-sa' }, 'Player A strategy'), h('select', { id: 'g-sa' }, stratOptions(scn.strategyA))),
      h('div', { class: 'field' }, h('label', { for: 'g-sb' }, 'Player B strategy'), h('select', { id: 'g-sb' }, stratOptions(scn.strategyB))),
      numField('g-rand', 'Random strategy: probability of cooperating', 0.5, { min: 0, max: 1, step: 0.05 }), numField('g-gen', 'Generous tit-for-tat: forgiveness probability', 0.1, { min: 0, max: 1, step: 0.05 })),
    h('fieldset', null, h('legend', null, 'Rounds and the shadow of the future'),
      numField('g-rounds', 'Number of rounds (fixed horizon)', 20, { min: 1, max: 200, step: 1 }),
      numField('g-cont', 'Continuation probability (leave 0 for the fixed horizon above)', 0, { min: 0, max: 0.99, step: 0.01, help: 'If above 0, each round continues with this probability (capped at 200 rounds), modelling an uncertain end.' })),
    h('fieldset', null, h('legend', null, 'Optional teaching controls (all are simulation assumptions)'),
      numField('g-noise', 'Execution noise: chance an intended action flips', 0, { min: 0, max: 0.5, step: 0.01 }),
      numField('g-perc', 'Information limit: chance an action is misperceived', 0, { min: 0, max: 0.5, step: 0.01 }),
      numField('g-detect', 'Enforcement: chance a defection is detected', 0, { min: 0, max: 1, step: 0.05 }), numField('g-pen', 'Enforcement: payoff penalty when detected', 0, { min: 0, max: 20, step: 0.5 }),
      numField('g-seed', 'Random seed (same seed, same run)', 42, { min: 0, max: 4294967295, step: 1 })),
    h('div', { class: 'actions' },
      h('button', { type: 'submit', id: 'g-run' }, 'Run simulation'),
      h('button', { type: 'button', onclick: () => { form.reset(); readForm(); run(); } }, 'Reset to defaults'),
      h('button', { type: 'button', onclick: () => { form.querySelector('#g-seed').value = String(Math.floor(Math.random() * 1e9)); run(); } }, 'New random seed'),
      h('button', { type: 'button', onclick: () => runTournament() }, 'Compare all strategies'),
      h('button', { type: 'button', onclick: () => saveRun() }, 'Save this run in this browser')));

  const problems = h('div', { id: 'g-problems', role: 'alert', 'aria-live': 'assertive' });
  const matrix = h('div', { id: 'g-matrix' });
  const out = h('div', { id: 'g-out', 'aria-live': 'polite' });
  const tour = h('div', { id: 'g-tour' });
  const savedBox = h('div', { id: 'g-saved' });

  const v = (id) => form.querySelector(`#${id}`).value;
  function readForm() {
    scn = defaultScenario({
      payoffs: { T: Number(v('g-T')), R: Number(v('g-R')), P: Number(v('g-P')), S: Number(v('g-S')) }, strategyA: v('g-sa'), strategyB: v('g-sb'),
      strategyParams: { randomCooperateProbability: Number(v('g-rand')), generosity: Number(v('g-gen')) },
      rounds: Math.round(Number(v('g-rounds'))), continuationProbability: Number(v('g-cont')) > 0 ? Number(v('g-cont')) : null,
      executionNoise: Number(v('g-noise')), perceptionError: Number(v('g-perc')), enforcement: { detectionProbability: Number(v('g-detect')), penalty: Number(v('g-pen')) }, seed: Math.round(Number(v('g-seed'))),
    });
    const chk = checkPayoffs(scn.payoffs);
    const sv = validate(GameScenario, scn);
    clear(problems);
    const msgs = [...chk.errors, ...chk.warnings.map((w) => `Note: ${w}`), ...(sv.ok ? [] : sv.issues.filter((i) => !i.path.startsWith('payoffs')).map((i) => `${i.path}: ${i.message}`))];
    for (const m of msgs) problems.append(h('p', { class: m.startsWith('Note') ? 'state' : 'state state-error' }, m));
    form.querySelector('#g-run').disabled = !(chk.ok && sv.ok);
    renderMatrix();
    return chk.ok && sv.ok;
  }

  function renderMatrix() {
    const { T, R, P, S } = scn.payoffs;
    clear(matrix);
    matrix.append(h('h3', null, 'Payoff matrix'),
      h('p', null, 'Each round both players choose at the same time between Cooperate (C) and Defect (D). These are neutral model labels. Each cell shows (Player A payoff, Player B payoff).'),
      h('div', { class: 'table-wrap' }, h('table', null, h('caption', null, `Payoffs: T=${T}, R=${R}, P=${P}, S=${S}`),
        h('thead', null, h('tr', null, h('td', null), h('th', { scope: 'col' }, 'B cooperates'), h('th', { scope: 'col' }, 'B defects'))),
        h('tbody', null, h('tr', null, h('th', { scope: 'row' }, 'A cooperates'), h('td', null, `R, R = ${R}, ${R}`), h('td', null, `S, T = ${S}, ${T}`)), h('tr', null, h('th', { scope: 'row' }, 'A defects'), h('td', null, `T, S = ${T}, ${S}`), h('td', null, `P, P = ${P}, ${P}`))))),
      h('p', { class: 'small' }, `Payoff ordering: temptation T (${T}) > reward R (${R}) > punishment P (${P}) > sucker S (${S}). Whatever the other player does, defecting pays more in a single round, yet mutual cooperation (${R} each) beats mutual defection (${P} each). The standard iterated model also asks 2R > T + S (${2 * R} > ${T + S}).`));
  }

  function showRun(run) {
    lastRun = run;
    const sm = summarizeRun(run);
    clear(out);
    out.append(h('h3', null, 'Result (simulation)'), simBadge(),
      h('dl', { class: 'kv' },
        h('dt', null, 'Rounds played'), h('dd', null, String(sm.rounds)), h('dt', null, 'Totals'), h('dd', null, `Player A ${run.totals.A}; Player B ${run.totals.B}`),
        h('dt', null, 'Average payoff per round'), h('dd', null, `A ${sm.avgA.toFixed(2)}; B ${sm.avgB.toFixed(2)}`),
        h('dt', null, 'Cooperation rate'), h('dd', null, `A ${(sm.cooperationRateA * 100).toFixed(0)}%; B ${(sm.cooperationRateB * 100).toFixed(0)}%`),
        h('dt', null, 'Mutual cooperation / mutual defection rounds'), h('dd', null, `${sm.mutualCooperation} / ${sm.mutualDefection}`)),
      chart(run),
      h('h3', null, 'What this run shows and does not show'), explainRun(run).map((l) => h('p', null, l)),
      h('details', { open: true }, h('summary', null, 'Round-by-round'),
        table(`Rounds (${run.rounds.length})`, ['Round', 'A intended', 'B intended', 'A played', 'B played', 'A saw B as', 'B saw A as', 'Penalty A/B', 'Payoff A', 'Payoff B', 'Total A', 'Total B'],
          run.rounds.map((r) => [r.round, r.intendedA, r.intendedB, r.actualA, r.actualB, r.seenByA, r.seenByB, `${r.penaltyA}/${r.penaltyB}`, r.payoffA, r.payoffB, r.cumulativeA, r.cumulativeB]))),
      h('p', { class: 'small muted' }, `Engine ${run.engineVersion}, seed ${run.seed}. Run id ${run.id}.`));
  }

  function run() { if (!readForm()) return; showRun(playMatch(scn)); }
  function runTournament() {
    if (!readForm()) return;
    const t = tournament(scn);
    const label = (id) => STRATEGIES.find((s) => s.id === id).label;
    clear(tour);
    tour.append(h('h3', null, 'Strategy comparison (simulation)'), h('p', { class: 'small' }, 'Average payoff per round for the row strategy against the column strategy, under the current assumptions. Change the payoffs, noise or horizon and the ranking can change: that is the lesson, not a claim about anyone.'),
      table('Average payoff per round (row = Player A)', ['A \\ B', ...t.strategyIds.map(label), 'Row average'], t.matrix.map((row, i) => [label(t.strategyIds[i]), ...row.map((x) => x.toFixed(2)), t.averages[i].toFixed(2)]), { rowHeader: true }));
  }
  function renderSaved() {
    const s = loadSim();
    clear(savedBox);
    savedBox.append(h('h3', null, 'Saved in this browser only'), s.runs.length ? table('Saved simulation runs', ['Run', 'A', 'B', 'Totals A / B', 'Rounds'], s.runs.map((r) => [r.id, r.scenarioSnapshot.strategyA, r.scenarioSnapshot.strategyB, `${r.totals.A} / ${r.totals.B}`, r.rounds.length])) : h('p', { class: 'muted' }, 'Nothing saved. Saved data never leaves this device.'),
      s.runs.length ? h('button', { type: 'button', onclick: () => { clearSim(); renderSaved(); } }, 'Delete saved simulation data') : null);
  }
  function saveRun() {
    if (!lastRun) { run(); }
    if (!lastRun) return;
    const s = loadSim();
    s.scenarios.push(scn); s.runs.push(lastRun);
    saveSim(s); renderSaved();
  }

  form.addEventListener('input', readForm); form.addEventListener('change', readForm);

  const el = h('div', { class: 'sim-zone' },
    h('header', { class: 'page-head' }, h('h1', { id: 'page-title', tabindex: '-1' }, 'Game Lab: Iterated Prisoner\'s Dilemma'), simBadge(),
      h('p', { class: 'lead' }, 'A separate, educational simulator for strategic incentives. It is a standard repeated-game teaching model, not a reproduction of any earlier custom game.')),
    h('div', { class: 'callout callout-sim', role: 'note' }, h('strong', null, 'Simulation only. '), SIM_DISCLAIMER),
    h('h2', null, 'How it works'),
    h('ul', null,
      h('li', null, 'Two players play repeated rounds. In each round each chooses Cooperate or Defect without knowing the other\'s current choice.'),
      h('li', null, 'Payoffs come from the matrix below. The values are assumptions you can change; the lab refuses orderings that are not a Prisoner\'s Dilemma.'),
      h('li', null, 'Strategies are simplified rules. They are labels for teaching, not descriptions of real people or governments.'),
      h('li', null, 'Noise, misperception, enforcement and an uncertain end illustrate ideas such as information limits, enforcement and the shadow of the future. Reputation is not modelled in this MVP.')),
    h('details', null, h('summary', null, 'Strategy descriptions'), h('ul', null, STRATEGIES.map((s) => h('li', null, h('strong', null, s.label), `: ${s.description} ${s.simplification}`)))),
    matrix, h('h2', null, 'Assumptions'), form, problems, h('h2', null, 'Results'), out, tour, savedBox,
    h('p', { class: 'callout callout-sim' }, 'Reminder: a simulated outcome cannot predict real political behavior, prove a causal mechanism, establish intent, or validate any forecast or assessment on this site.'));
  readForm(); run(); renderSaved();
  return el;
}
