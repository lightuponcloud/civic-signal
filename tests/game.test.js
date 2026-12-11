import { describe, it, expect } from './harness.js';
import { DEFAULT_PAYOFFS, STRATEGIES, checkPayoffs, defaultScenario, playMatch, summarizeRun, explainRun, tournament, makeRng, expectedMatrix, evolve, runField } from '../site/js/game/engine.js';
import { GameRun, GameScenario, SIM_NAMESPACE, SIM_DISCLAIMER } from '../site/js/game/schema.js';
import { validate } from '../site/js/schemas/s.js';

const T = '2026-01-01T00:00:00Z';
const play = (o) => playMatch(defaultScenario(o), { now: T });

describe('Game Lab payoffs', () => {
  it('uses the standard T>R>P>S defaults and reports the ordering', () => {
    expect(DEFAULT_PAYOFFS).toEqual({ T: 5, R: 3, P: 1, S: 0 });
    expect(checkPayoffs(DEFAULT_PAYOFFS).ok).toBe(true);
    expect(checkPayoffs(DEFAULT_PAYOFFS).warnings).toHaveLength(0);
  });
  it('rejects orderings that are not a Prisoner\'s Dilemma', () => {
    expect(checkPayoffs({ T: 3, R: 3, P: 1, S: 0 }).ok).toBe(false);
    expect(checkPayoffs({ T: 5, R: 1, P: 3, S: 0 }).ok).toBe(false);
    expect(checkPayoffs({ T: 5, R: 3, P: 1, S: 1 }).ok).toBe(false);
    expect(() => play({ payoffs: { T: 1, R: 2, P: 3, S: 4 } })).toThrow(/Prisoner/);
  });
  it('warns when 2R > T+S fails', () => {
    const r = checkPayoffs({ T: 10, R: 3, P: 1, S: 0 });
    expect(r.ok).toBe(true);
    expect(r.warnings.length).toBe(1);
  });
});

describe('Game Lab round behavior', () => {
  it('pays T/S for a defector against a cooperator in one round', () => {
    const run = play({ strategyA: 'always_defect', strategyB: 'always_cooperate', rounds: 1 });
    expect(run.rounds[0].payoffA).toBe(5);
    expect(run.rounds[0].payoffB).toBe(0);
  });
  it('pays R,R for mutual cooperation and P,P for mutual defection', () => {
    expect(play({ strategyA: 'always_cooperate', strategyB: 'always_cooperate', rounds: 10 }).totals).toEqual({ A: 30, B: 30 });
    expect(play({ strategyA: 'always_defect', strategyB: 'always_defect', rounds: 10 }).totals).toEqual({ A: 10, B: 10 });
  });
  it('tit-for-tat cooperates first, then copies; against always-defect it loses once', () => {
    const run = play({ strategyA: 'tit_for_tat', strategyB: 'always_defect', rounds: 10 });
    expect(run.rounds[0].actualA).toBe('C');
    expect(run.rounds[1].actualA).toBe('D');
    expect(run.totals).toEqual({ A: 0 + 9 * 1, B: 5 + 9 * 1 });
  });
  it('tit-for-tat against itself cooperates throughout', () => {
    const run = play({ strategyA: 'tit_for_tat', strategyB: 'tit_for_tat', rounds: 12 });
    expect(summarizeRun(run).mutualCooperation).toBe(12);
  });
  it('grim trigger retaliates permanently after one perceived defection', () => {
    const run = play({ strategyA: 'grim_trigger', strategyB: 'random', strategyParams: { randomCooperateProbability: 0.5, generosity: 0.1 }, rounds: 30, seed: 7 });
    const firstD = run.rounds.findIndex((r) => r.actualB === 'D');
    if (firstD >= 0) for (const r of run.rounds.slice(firstD + 1)) expect(r.actualA).toBe('D');
  });
  it('generous tit-for-tat sometimes forgives; plain tit-for-tat never does', () => {
    const g = play({ strategyA: 'generous_tit_for_tat', strategyB: 'always_defect', strategyParams: { randomCooperateProbability: 0.5, generosity: 0.5 }, rounds: 60, seed: 3 });
    expect(g.rounds.slice(1).some((r) => r.actualA === 'C')).toBe(true);
    const t = play({ strategyA: 'tit_for_tat', strategyB: 'always_defect', rounds: 60, seed: 3 });
    expect(t.rounds.slice(1).every((r) => r.actualA === 'D')).toBe(true);
  });
  it('is deterministic for a seed and varies across seeds when randomness is on', () => {
    const o = { strategyA: 'random', strategyB: 'random', rounds: 40, executionNoise: 0.2 };
    expect(play({ ...o, seed: 5 }).rounds).toEqual(play({ ...o, seed: 5 }).rounds);
    expect(JSON.stringify(play({ ...o, seed: 5 }).rounds)).not.toBe(JSON.stringify(play({ ...o, seed: 6 }).rounds));
    const r = makeRng(1); const r2 = makeRng(1);
    expect(r()).toBe(r2());
  });
  it('execution noise flips some intended actions', () => {
    const run = play({ strategyA: 'always_cooperate', strategyB: 'always_cooperate', rounds: 100, executionNoise: 0.4, seed: 11 });
    expect(run.rounds.some((r) => r.intendedA !== r.actualA)).toBe(true);
  });
  it('information limits make a player misperceive the other\'s action', () => {
    const run = play({ strategyA: 'tit_for_tat', strategyB: 'always_cooperate', rounds: 100, perceptionError: 0.4, seed: 4 });
    expect(run.rounds.some((r) => r.actualB === 'C' && r.seenByA === 'D')).toBe(true);
    expect(run.rounds.some((r) => r.actualA === 'D')).toBe(true); // a misperception triggered retaliation
  });
  it('enforcement penalises detected defection and changes effective payoffs', () => {
    const run = play({ strategyA: 'always_defect', strategyB: 'always_defect', rounds: 5, enforcement: { detectionProbability: 1, penalty: 2 } });
    expect(run.rounds[0].payoffA).toBe(1 - 2);
    expect(run.totals.A).toBe(-5);
  });
  it('supports an uncertain horizon (continuation probability) within bounds and reproducibly', () => {
    const a = play({ continuationProbability: 0.9, seed: 21 });
    expect(a.rounds.length).toBeGreaterThan(0);
    expect(a.rounds.length <= 200).toBe(true);
    expect(play({ continuationProbability: 0.9, seed: 21 }).rounds.length).toBe(a.rounds.length);
    expect(play({ continuationProbability: null, seed: 21, rounds: 7 }).rounds.length).toBe(7);
  });
  it('cumulative totals equal the sum of round payoffs', () => {
    const run = play({ strategyA: 'random', strategyB: 'tit_for_tat', rounds: 50, seed: 9, enforcement: { detectionProbability: 0.5, penalty: 1 } });
    expect(run.totals.A).toBe(run.rounds.reduce((s, r) => s + r.payoffA, 0));
    expect(run.rounds.at(-1).cumulativeB).toBe(run.totals.B);
  });
  it('compares all strategies in a tournament matrix', () => {
    const t = tournament(defaultScenario({ rounds: 20 }));
    expect(t.matrix).toHaveLength(STRATEGIES.length);
    expect(t.matrix[0]).toHaveLength(STRATEGIES.length);
  });
});

describe('Game Lab explanation and simulation-data isolation', () => {
  it('always states what the run does and does not show', () => {
    const text = explainRun(play({})).join(' ');
    expect(text).toContain('What this shows');
    expect(text).toContain('does not show');
    expect(text).toContain('real person');
  });
  it('produces records in the simulation namespace that validate and carry the disclaimer', () => {
    const scn = defaultScenario();
    const run = playMatch(scn, { now: T });
    expect(validate(GameScenario, scn).ok).toBe(true);
    expect(validate(GameRun, run).ok).toBe(true);
    expect(run.namespace).toBe(SIM_NAMESPACE);
    expect(run.disclaimer).toBe(SIM_DISCLAIMER);
    expect(SIM_DISCLAIMER).toContain('not evidence');
  });
  it('every strategy is documented as a simplified model', () => {
    for (const s of STRATEGIES) { expect(s.namespace).toBe('simulation'); expect(s.simplification.length).toBeGreaterThan(10); }
  });
});

describe('Game Lab: win-stay lose-shift and population dynamics', () => {
  const ids = STRATEGIES.map((s) => s.id);
  const ix = (id) => ids.indexOf(id);
  it('win-stay, lose-shift starts cooperative, shifts after being exploited and returns after mutual defection', () => {
    const run = play({ strategyA: 'win_stay_lose_shift', strategyB: 'always_defect', rounds: 6 });
    expect(run.rounds.map((r) => r.actualA).join('')).toBe('CDCDCD');
  });
  it('the expected payoff matrix is deterministic and, with no chance of meeting again, defection beats cooperation', () => {
    const o = { continuationProbability: 0, samples: 3 };
    const a = expectedMatrix(ids, o), b = expectedMatrix(ids, o);
    expect(a).toEqual(b);
    expect(a[ix('always_defect')][ix('always_cooperate')]).toBe(5);
    expect(a[ix('always_cooperate')][ix('always_defect')]).toBe(0);
  });
  it('population shares always sum to one and never go negative', () => {
    const hist = evolve(expectedMatrix(ids, { continuationProbability: 0.9, samples: 6 }), 40);
    expect(hist).toHaveLength(41);
    for (const x of hist) { expect(Math.abs(x.reduce((p, q) => p + q, 0) - 1) < 1e-9).toBe(true); expect(x.every((v) => v >= 0)).toBe(true); }
  });
  it('with no chance of meeting again defection takes over; with a long shadow, strategies that cooperate first take over', () => {
    const coop = ['tit_for_tat', 'generous_tit_for_tat', 'win_stay_lose_shift', 'grim_trigger', 'always_cooperate'];
    const last = (p) => { const h = evolve(expectedMatrix(ids, { continuationProbability: p, samples: 8 }), 70); return h[h.length - 1]; };
    const short = last(0), long = last(0.95);
    expect(short[ix('always_defect')] > 0.4).toBe(true);
    expect(coop.reduce((s, id) => s + long[ix(id)], 0) > 0.5).toBe(true);
    expect(long[ix('always_defect')] < short[ix('always_defect')]).toBe(true);
  });
});

describe('Game Lab: the long contest (runField) and the population contest with newcomers', () => {
  const ids = STRATEGIES.map((s) => s.id);
  const ix = (id) => ids.indexOf(id);
  const calm = runField(ids, { rounds: 300, executionNoise: 0, samples: 3 });
  it('is deterministic and follows the same rules as a single match (a pure defector earns 5 per round against a pure cooperator)', () => {
    const again = runField(ids, { rounds: 300, executionNoise: 0, samples: 3 });
    expect(again.matrix).toEqual(calm.matrix);
    expect(calm.matrix[ix('always_defect')][ix('always_cooperate')]).toBe(5);
    expect(calm.matrix[ix('always_cooperate')][ix('always_defect')]).toBe(0);
    expect(calm.matrix[ix('tit_for_tat')][ix('tit_for_tat')]).toBe(3);
  });
  it('matches playMatch for the same seed: its average score for one sample equals the match total over the rounds', () => {
    const one = runField(['tit_for_tat', 'always_defect'], { rounds: 200, executionNoise: 0.05, samples: 1, seed: 5 });
    const run = playMatch(defaultScenario({ strategyA: 'tit_for_tat', strategyB: 'always_defect', rounds: 200, executionNoise: 0.05, seed: (5 + 0 * 7919 + 1 * 104729) >>> 0 }), { now: T });
    expect(Math.abs(one.matrix[0][1] - run.totals.A / 200) < 1e-4).toBe(true);
    expect(Math.abs(one.matrix[1][0] - run.totals.B / 200) < 1e-4).toBe(true);
  });
  it('reports shares of mutual cooperation and defection that are valid, and a cooperation strip with one value per slice', () => {
    for (let i = 0; i < ids.length; i++) for (let j = 0; j < ids.length; j++) { expect(calm.cc[i][j] + calm.dd[i][j] <= 1 + 1e-9).toBe(true); expect(calm.coop[i][j]).toHaveLength(100); }
    expect(calm.cc[ix('tit_for_tat')][ix('generous_tit_for_tat')] > 0.99).toBe(true);
    expect(Math.abs(calm.dd[ix('always_defect')][ix('always_defect')] - 1) < 1e-9).toBe(true);
  });
  it('mistakes lock grim trigger into feud with itself and tit-for-tat stays out of it much more often', () => {
    const noisy = runField(ids, { rounds: 500, executionNoise: 0.03, samples: 6 });
    expect(noisy.dd[ix('grim_trigger')][ix('grim_trigger')] > 0.7).toBe(true);
    expect(noisy.dd[ix('generous_tit_for_tat')][ix('generous_tit_for_tat')] < noisy.dd[ix('grim_trigger')][ix('grim_trigger')] - 0.3).toBe(true);
  });
  it('with rare mistakes and a few newcomers, generous tit-for-tat clearly takes over the population and no strategy is ever extinct', () => {
    const f = runField(ids, { rounds: 1000, executionNoise: 0.02, samples: 12 });
    const fin = evolve(f.matrix, 120, null, 0.01)[120];
    const sorted = [...fin].sort((a, b) => b - a);
    expect(fin[ix('generous_tit_for_tat')]).toBe(sorted[0]);
    expect(sorted[0] > 1.5 * sorted[1]).toBe(true);
    expect(Math.min(...fin) > 0).toBe(true);
    expect(Math.abs(fin.reduce((a, b) => a + b, 0) - 1) < 1e-9).toBe(true);
  });
  it('with no mistakes the strategies that start nice score the same against each other, so none pulls clearly ahead', () => {
    const f = runField(ids, { rounds: 1000, executionNoise: 0, samples: 12 });
    const fin = evolve(f.matrix, 120, null, 0.01)[120];
    const sorted = [...fin].sort((a, b) => b - a);
    expect(sorted[0] < 1.5 * sorted[1]).toBe(true);
    expect(fin[ix('always_defect')] < 0.02).toBe(true);
  });
  it('describes win-stay, lose-shift as it behaves: cooperate when both made the same move', () => {
    const d = STRATEGIES.find((s) => s.id === 'win_stay_lose_shift').description;
    expect(d).toContain('same move');
    expect(d).toContain('differed');
  });
});
