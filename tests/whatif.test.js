import { describe, it, expect } from './harness.js';
import { fetchJson } from './util.js';
import { validate } from '../site/js/schemas/s.js';
import { DyadFile } from '../site/js/schemas/live.js';
import { STRATEGIES, strategy, makeRng, measuredVec, sampleMeasured, transitionMatrix, evolveDistribution, stationary, startDistribution, simulate, strategyGrid, compare, modelCheck, lowData } from '../site/js/lib/whatif.js';

const dyads = await fetchJson('../site/data/live/dyads.json');
const pair = dyads.pairs.find((p) => (p.a === 'RUS' && p.b === 'UKR') || (p.a === 'UKR' && p.b === 'RUS'));
const near = (a, b, e = 1e-9) => Math.abs(a - b) < e;
const V = (id) => strategy(id).vec;
const P = (a, b) => transitionMatrix(V(a), V(b));

describe('what-if model: exact rules', () => {
  it('every row of a transition matrix is a probability distribution', () => {
    for (const a of STRATEGIES.filter((s) => s.vec)) for (const b of STRATEGIES.filter((s) => s.vec)) for (const row of P(a.id, b.id)) expect(near(row.reduce((x, y) => x + y, 0), 1)).toBe(true);
  });
  it('two defectors end up in mutual conflict after one week, whatever happened before', () => {
    for (let s = 0; s < 4; s++) expect(evolveDistribution(startDistribution(s), P('always_defect', 'always_defect'), 1)[1]).toEqual([0, 0, 0, 1]);
  });
  it('two tit-for-tat sides stay in mutual cooperation, and a one-sided conflict echoes back and forth', () => {
    expect(evolveDistribution(startDistribution(0), P('tit_for_tat', 'tit_for_tat'), 5)[5]).toEqual([1, 0, 0, 0]);
    const d = evolveDistribution(startDistribution(1), P('tit_for_tat', 'tit_for_tat'), 3);
    expect(d[1]).toEqual([0, 0, 1, 0]); expect(d[2]).toEqual([0, 1, 0, 0]);
  });
  it('two win-stay lose-shift sides recover from a mistake in two weeks, which tit-for-tat cannot', () => {
    expect(evolveDistribution(startDistribution(1), P('win_stay_lose_shift', 'win_stay_lose_shift'), 2)[2]).toEqual([1, 0, 0, 0]);
  });
  it('a side that always cooperates against a tit-for-tat side pulls a conflict into cooperation within a week', () => {
    expect(evolveDistribution(startDistribution(3), P('always_cooperate', 'tit_for_tat'), 2)[2][0]).toBe(1);
  });
  it('a pure defector against tit-for-tat cannot be rewarded with cooperation after the first week', () => {
    expect(evolveDistribution(startDistribution(0), P('always_defect', 'tit_for_tat'), 3)[3]).toEqual([0, 0, 0, 1]);
  });
});

describe('what-if model: sampling and simulation', () => {
  it('simulations are reproducible and respect the strategies', () => {
    const side = { n: [10, 10, 10, 10], c: [5, 5, 5, 5], m: 0.5 };
    const o = { sideA: side, sideB: side, start: 3, weeks: 20, runs: 200, seed: 5 };
    expect(simulate(o)).toEqual(simulate(o));
    const coop = simulate({ ...o, stratA: 'always_cooperate', stratB: 'always_cooperate' });
    expect(coop.states[0].mean).toBe(20); expect(coop.thaw).toBe(1);
    const bad = simulate({ ...o, stratA: 'always_defect', stratB: 'always_defect' });
    expect(bad.states[3].mean).toBe(20); expect(bad.thaw).toBe(0);
  });
  it('sampled reaction probabilities lie between 0 and 1 and centre on the measured value', () => {
    const side = { n: [30, 5, 5, 100], c: [20, 2, 1, 10], m: 0.2 }, rng = makeRng(3), mean = [0, 0, 0, 0], N = 3000;
    for (let i = 0; i < N; i++) sampleMeasured(side, rng).forEach((p, k) => { expect(p >= 0 && p <= 1).toBe(true); mean[k] += p / N; });
    measuredVec(side).forEach((m, k) => expect(Math.abs(m - mean[k]) < 0.02).toBe(true));
  });
  it('data-poor reactions give wider ranges than data-rich ones', () => {
    const rich = { n: [400, 400, 400, 400], c: [200, 200, 200, 200], m: 0.5 }, poor = { n: [4, 4, 4, 4], c: [2, 2, 2, 2], m: 0.5 };
    const w = (side) => { const r = simulate({ sideA: side, sideB: side, start: 0, weeks: 52, runs: 600, seed: 2 }).states[0]; return r.hi - r.lo; };
    expect(w(poor) > w(rich)).toBe(true);
  });
  it('compare() calls a change clear only when the 80% ranges do not overlap, and does not mistake one-sided cooperation for a thaw', () => {
    const z = { mean: 0, lo: 0, hi: 0 };
    const mk = (cc, dd, one = 0, w = 1) => ({ states: [{ mean: cc, lo: cc - w, hi: cc + w }, { mean: one / 2, lo: 0, hi: 0 }, { mean: one / 2, lo: 0, hi: 0 }, { mean: dd, lo: dd - w, hi: dd + w }], thaw: 0 });
    expect(compare(mk(1, 50), mk(1, 49)).verdict).toBe('barely changes');
    expect(compare(mk(1, 50), mk(10, 40)).verdict).toBe('helps clearly');
    expect(compare(mk(10, 40), mk(1, 50)).verdict).toBe('makes things worse');
    expect(compare(mk(1, 50), mk(2, 0, 50)).verdict).toBe('turns conflict into one-sided cooperation');
    expect(compare(mk(1, 50, 0, 12), mk(8, 44, 0, 12)).verdict).toBe('helps a little');
    expect(compare(mk(1, 50, 0, 12), mk(8, 44, 0, 12)).clear).toBe(false);
  });
});
describe('what-if model: the real record', () => {
  it('dyads.json passes the schema and contains the Russia-Ukraine pair with both calibration windows', () => {
    expect(validate(DyadFile, dyads).issues.slice(0, 3)).toEqual([]);
    expect(!!pair && !!pair.recent && !!pair.all).toBe(true);
    expect(pair.recent.weeks).toBeGreaterThan(100); expect(pair.all.weeks).toBeGreaterThan(500);
  });
  it('observed state shares sum to one and counts add up to the transitions', () => {
    for (const k of ['recent', 'all']) { const c = pair[k]; expect(near(c.observed.reduce((x, y) => x + y, 0), 1, 0.01)).toBe(true); expect(c.sideA.n.reduce((x, y) => x + y, 0)).toBe(c.transitions); expect(c.sideB.n.reduce((x, y) => x + y, 0)).toBe(c.transitions); }
  });
  it('the fitted model reproduces the share of weeks each pair spends in each state to within 15 points (total variation) for most pairs', () => {
    let ok = 0, n = 0;
    for (const p of dyads.pairs) if (p.all) { n++; if (modelCheck(p.all).error < 0.15) ok++; }
    expect(ok / n > 0.8).toBe(true);
  });
  it('the strategy grid covers every combination and "as measured" against "as measured" matches the baseline simulation', () => {
    const g = strategyGrid({ sideA: pair.recent.sideA, sideB: pair.recent.sideB, start: pair.recent.last.state });
    expect(g).toHaveLength(STRATEGIES.length); expect(g[0]).toHaveLength(STRATEGIES.length);
    const sim = simulate({ sideA: pair.recent.sideA, sideB: pair.recent.sideB, start: pair.recent.last.state, runs: 2000, seed: 9 });
    expect(Math.abs(sim.states[3].mean - g[0][0].dd) < 4).toBe(true);
  });
  it('flags reactions that rest on very few observed weeks', () => {
    expect(lowData(pair.recent.sideA).some(Boolean)).toBe(true);
  });
});
