// Iterated Prisoner's Dilemma teaching engine. Deterministic given a seed. Plain JS, browser-safe.
// Isolated: imports only the generic validator and the simulation schema.
import { SIM_NAMESPACE, ENGINE_VERSION, SIM_DISCLAIMER } from './schema.js';

export const DEFAULT_PAYOFFS = Object.freeze({ T: 5, R: 3, P: 1, S: 0 });

export const STRATEGIES = [
  { namespace: SIM_NAMESPACE, id: 'always_cooperate', label: 'Always cooperate', description: 'Plays "cooperate" every round regardless of what the other player does.', simplification: 'A fixed rule used for teaching; not a description of any real actor.' },
  { namespace: SIM_NAMESPACE, id: 'always_defect', label: 'Always defect', description: 'Plays "defect" every round. "Defect" is a model action label, not a moral judgment.', simplification: 'A fixed rule used for teaching; not a description of any real actor.' },
  { namespace: SIM_NAMESPACE, id: 'tit_for_tat', label: 'Tit-for-tat', description: 'Cooperates first, then repeats what it believes the other player did last round.', simplification: 'Reciprocity reduced to one rule. Real decisions involve many more factors.' },
  { namespace: SIM_NAMESPACE, id: 'generous_tit_for_tat', label: 'Generous tit-for-tat', description: 'Like tit-for-tat, but after a perceived defection it still cooperates with a set "generosity" probability.', simplification: 'Forgiveness modelled as a single probability.' },
  { namespace: SIM_NAMESPACE, id: 'grim_trigger', label: 'Grim trigger', description: 'Cooperates until it perceives one defection, then defects for the rest of the run (permanent retaliation).', simplification: 'An extreme retaliation rule used to illustrate the shadow of the future.' },
  { namespace: SIM_NAMESPACE, id: 'win_stay_lose_shift', label: 'Win-stay, lose-shift', description: 'Cooperates when both players made the same move last round (both cooperated, or both defected) and defects when they differed: it repeats a move that paid well and switches after one that did not.', simplification: 'A one-rule learner (also called Pavlov); a teaching model, not a description of any real actor.' },
  { namespace: SIM_NAMESPACE, id: 'random', label: 'Random / noisy', description: 'Cooperates with a fixed probability each round, independent of history.', simplification: 'Randomness stands in for unmodelled behaviour; it is not a claim that real actors behave randomly.' },
];

export function checkPayoffs({ T, R, P, S }) {
  const errors = [];
  const warnings = [];
  if (![T, R, P, S].every(Number.isFinite)) errors.push('All four payoffs must be numbers.');
  else {
    if (!(T > R && R > P && P > S)) errors.push('Not a Prisoner\'s Dilemma: the ordering must satisfy T > R > P > S (temptation > reward > punishment > sucker).');
    if (!(2 * R > T + S)) warnings.push('2R > T + S does not hold: players could do better by alternating exploitation than by mutual cooperation. This departs from the standard iterated teaching model.');
  }
  return { ok: errors.length === 0, errors, warnings };
}

// mulberry32 seeded PRNG
export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// history entries: { mine: 'C'|'D', theirPerceived: 'C'|'D' }
export function decide(strategyId, history, params, rng) {
  const last = history[history.length - 1];
  switch (strategyId) {
    case 'always_cooperate': return 'C';
    case 'always_defect': return 'D';
    case 'tit_for_tat': return last ? last.theirPerceived : 'C';
    case 'generous_tit_for_tat':
      if (!last) return 'C';
      if (last.theirPerceived === 'C') return 'C';
      return rng() < params.generosity ? 'C' : 'D';
    case 'grim_trigger': return history.some((h) => h.theirPerceived === 'D') ? 'D' : 'C';
    case 'win_stay_lose_shift': return !last ? 'C' : last.mine === last.theirPerceived ? 'C' : 'D';
    case 'random': return rng() < params.randomCooperateProbability ? 'C' : 'D';
    default: throw new Error(`Unknown strategy: ${strategyId}`);
  }
}

const base = ({ T, R, P, S }, a, b) => {
  if (a === 'C' && b === 'C') return [R, R];
  if (a === 'D' && b === 'D') return [P, P];
  if (a === 'D') return [T, S];
  return [S, T];
};

export function defaultScenario(overrides = {}) {
  return {
    namespace: SIM_NAMESPACE, id: 'scn_default', name: 'Teaching scenario', payoffs: { ...DEFAULT_PAYOFFS },
    strategyA: 'tit_for_tat', strategyB: 'always_defect',
    strategyParams: { randomCooperateProbability: 0.5, generosity: 0.1 },
    rounds: 20, continuationProbability: null, executionNoise: 0, perceptionError: 0,
    enforcement: { detectionProbability: 0, penalty: 0 }, seed: 42, ...overrides,
  };
}

export function playMatch(scn, { now = new Date().toISOString(), runId } = {}) {
  const chk = checkPayoffs(scn.payoffs);
  if (!chk.ok) throw new Error(chk.errors.join(' '));
  const rng = makeRng(scn.seed);
  const maxRounds = scn.continuationProbability == null ? scn.rounds : 200;
  const histA = [];
  const histB = [];
  const rounds = [];
  let cumA = 0;
  let cumB = 0;
  for (let r = 1; r <= maxRounds; r++) {
    if (r > 1 && scn.continuationProbability != null && rng() >= scn.continuationProbability) break;
    const intendedA = decide(scn.strategyA, histA, scn.strategyParams, rng);
    const intendedB = decide(scn.strategyB, histB, scn.strategyParams, rng);
    const actualA = rng() < scn.executionNoise ? (intendedA === 'C' ? 'D' : 'C') : intendedA;
    const actualB = rng() < scn.executionNoise ? (intendedB === 'C' ? 'D' : 'C') : intendedB;
    const [bpA, bpB] = base(scn.payoffs, actualA, actualB);
    let penA = 0;
    let penB = 0;
    let detectedA = false;
    let detectedB = false;
    if (scn.enforcement.penalty > 0) {
      if (actualA === 'D' && rng() < scn.enforcement.detectionProbability) { penA = scn.enforcement.penalty; detectedA = true; }
      if (actualB === 'D' && rng() < scn.enforcement.detectionProbability) { penB = scn.enforcement.penalty; detectedB = true; }
    }
    const seenByA = rng() < scn.perceptionError ? (actualB === 'C' ? 'D' : 'C') : actualB;
    const seenByB = rng() < scn.perceptionError ? (actualA === 'C' ? 'D' : 'C') : actualA;
    const payA = bpA - penA;
    const payB = bpB - penB;
    cumA += payA;
    cumB += payB;
    histA.push({ mine: actualA, theirPerceived: seenByA });
    histB.push({ mine: actualB, theirPerceived: seenByB });
    rounds.push({ round: r, intendedA, intendedB, actualA, actualB, seenByA, seenByB, basePayoffA: bpA, basePayoffB: bpB, penaltyA: penA, penaltyB: penB, detectedA, detectedB, payoffA: payA, payoffB: payB, cumulativeA: cumA, cumulativeB: cumB });
  }
  return {
    namespace: SIM_NAMESPACE, id: runId || `run_${scn.seed}_${rounds.length}_${scn.strategyA}_${scn.strategyB}`,
    scenarioId: scn.id, scenarioSnapshot: structuredCloneSafe(scn), engineVersion: ENGINE_VERSION, seed: scn.seed, ranAt: now,
    rounds, totals: { A: cumA, B: cumB }, disclaimer: SIM_DISCLAIMER,
  };
}

const structuredCloneSafe = (o) => JSON.parse(JSON.stringify(o));

export function summarizeRun(run) {
  const n = run.rounds.length;
  const count = (key, v) => run.rounds.filter((r) => r[key] === v).length;
  return {
    rounds: n,
    mutualCooperation: run.rounds.filter((r) => r.actualA === 'C' && r.actualB === 'C').length,
    mutualDefection: run.rounds.filter((r) => r.actualA === 'D' && r.actualB === 'D').length,
    cooperationRateA: n ? count('actualA', 'C') / n : 0,
    cooperationRateB: n ? count('actualB', 'C') / n : 0,
    avgA: n ? run.totals.A / n : 0,
    avgB: n ? run.totals.B / n : 0,
  };
}

export function explainRun(run) {
  const sm = summarizeRun(run);
  const scn = run.scenarioSnapshot;
  const label = (id) => STRATEGIES.find((x) => x.id === id)?.label ?? id;
  const lines = [];
  lines.push(`This run played ${sm.rounds} round(s) of "${label(scn.strategyA)}" (Player A) against "${label(scn.strategyB)}" (Player B) with payoffs T=${scn.payoffs.T}, R=${scn.payoffs.R}, P=${scn.payoffs.P}, S=${scn.payoffs.S}, seed ${scn.seed}.`);
  lines.push(`Mutual cooperation occurred in ${sm.mutualCooperation} round(s) and mutual defection in ${sm.mutualDefection}. Totals: A = ${run.totals.A}, B = ${run.totals.B}.`);
  if (sm.mutualCooperation > sm.rounds / 2) lines.push('Most rounds were mutual cooperation. In this model, repeated play together with reciprocal rules can make cooperation sustainable, which is the "shadow of the future" idea.');
  else if (sm.mutualDefection > sm.rounds / 2) lines.push('Most rounds were mutual defection. In this model, that is the stable outcome of one-shot incentives when nothing makes cooperation self-enforcing.');
  else lines.push('The run mixed outcomes; compare the round table to see where choices diverged.');
  if (scn.executionNoise > 0 || scn.perceptionError > 0) lines.push('Noise or misperception was switched on, so some choices or observations differ from the intended ones; with reciprocal rules, a single error can trigger retaliation spirals.');
  if (scn.enforcement.penalty > 0) lines.push('An enforcement assumption was active: detected defections were penalised, which changes the effective payoffs.');
  lines.push('What this shows: how the chosen rules and assumed payoffs interact in a controlled model. What it does not show: how any real person, organisation or country behaves, why anyone acted as they did, or whether any real-world forecast is right.');
  return lines;
}

export function tournament(scn, strategyIds = STRATEGIES.map((x) => x.id)) {
  const matrix = strategyIds.map((a, ia) => strategyIds.map((b, ib) => {
    const run = playMatch({ ...scn, strategyA: a, strategyB: b, seed: (scn.seed + ia * 101 + ib * 7) >>> 0 }, { now: '1970-01-01T00:00:00Z' });
    return run.totals.A / run.rounds.length;
  }));
  const averages = matrix.map((row) => row.reduce((x, y) => x + y, 0) / row.length);
  return { strategyIds, matrix, averages };
}

// Average payoff per round of every strategy against every other, when each round is followed by another with probability `continuationProbability`
// and each intended move is flipped with probability `executionNoise`. Averaged over `samples` seeded runs, so the same inputs give the same matrix.
export function expectedMatrix(strategyIds, { continuationProbability = 0.9, executionNoise = 0, samples = 24, seed = 1 } = {}) {
  const base = defaultScenario({ continuationProbability: Math.min(continuationProbability, 0.99), executionNoise, rounds: 200 });
  return strategyIds.map((a, ia) => strategyIds.map((b, ib) => {
    let sum = 0;
    for (let k = 0; k < samples; k++) {
      const run = playMatch({ ...base, strategyA: a, strategyB: b, seed: (seed + ia * 7919 + ib * 104729 + k * 15485863) >>> 0 }, { now: '1970-01-01T00:00:00Z' });
      sum += run.totals.A / run.rounds.length;
    }
    return sum / samples;
  }));
}

// Discrete replicator dynamics: a strategy's share grows in proportion to how well it scores against the current population.
// Returns the share of every strategy at every generation (generation 0 is the starting population).
// `mutation` (default 0) is the share of each generation that re-picks a strategy at random (newcomers, experiments): it stops any strategy from
// disappearing for good, so a strategy that was wiped out can come back and a population that has become too trusting can be exploited again.
export function evolve(matrix, generations = 80, start = null, mutation = 0) {
  const n = matrix.length;
  let x = start ? [...start] : Array.from({ length: n }, () => 1 / n);
  const history = [x];
  for (let g = 0; g < generations; g++) {
    const fit = matrix.map((row) => row.reduce((acc, v, j) => acc + v * x[j], 0));
    const mean = fit.reduce((acc, f, i) => acc + f * x[i], 0);
    x = x.map((xi, i) => (mean > 0 ? (xi * fit[i]) / mean : xi));
    const s = x.reduce((a, b) => a + b, 0);
    x = x.map((v) => (1 - mutation) * (v / s) + mutation / n);
    history.push(x);
  }
  return history;
}

// A long round-robin in the style of Axelrod's contest: every strategy plays every strategy (itself included) for `rounds` rounds, `samples` times
// with different seeds, and the results are averaged. Deterministic for the same inputs. Built on playMatch, so it follows exactly the same rules.
// Returns, for the ordered pair (i, j) meaning "strategy i against strategy j":
//   cum[i][j]   Float32Array(rounds): average total score of i after each round
//   coop[i][j]  Float32Array(bins):   how often i cooperated in each slice of the match (0 to 1)
//   cc[i][j], dd[i][j]                share of all rounds in which both cooperated / both defected
//   matrix[i][j]                      average score per round of i against j over the whole match
//   byRound[i]  Float32Array(rounds): average score per round of i, against the whole field, up to and including each round
export function runField(strategyIds, { rounds = 1000, executionNoise = 0, samples = 12, seed = 1, bins = 100 } = {}) {
  const n = strategyIds.length;
  const base = defaultScenario({ rounds, executionNoise, continuationProbability: null });
  const grid = (len) => Array.from({ length: n }, () => Array.from({ length: n }, () => new Float32Array(len)));
  const cum = grid(rounds), coop = grid(bins);
  const cc = Array.from({ length: n }, () => new Float64Array(n)), dd = Array.from({ length: n }, () => new Float64Array(n));
  const binOf = (r) => Math.min(bins - 1, Math.floor((r * bins) / rounds));
  const binSize = Array.from({ length: bins }, () => 0);
  for (let r = 0; r < rounds; r++) binSize[binOf(r)]++;
  for (let i = 0; i < n; i++) for (let j = i; j < n; j++) {
    const w = (i === j ? 0.5 : 1) / samples;                                   // against itself both seats feed the same entry
    for (let k = 0; k < samples; k++) {
      const run = playMatch({ ...base, strategyA: strategyIds[i], strategyB: strategyIds[j], seed: (seed + i * 7919 + j * 104729 + k * 15485863) >>> 0 }, { now: '1970-01-01T00:00:00Z' });
      for (let r = 0; r < rounds; r++) {
        const x = run.rounds[r], b = binOf(r);
        cum[i][j][r] += x.cumulativeA * w; cum[j][i][r] += x.cumulativeB * w;
        if (x.actualA === 'C') coop[i][j][b] += w / binSize[b];
        if (x.actualB === 'C') coop[j][i][b] += w / binSize[b];
        if (x.actualA === 'C' && x.actualB === 'C') { cc[i][j] += 1 / (rounds * samples); }
        else if (x.actualA === 'D' && x.actualB === 'D') { dd[i][j] += 1 / (rounds * samples); }
      }
    }
    cc[j][i] = cc[i][j]; dd[j][i] = dd[i][j];
  }
  const matrix = cum.map((row) => row.map((c) => c[rounds - 1] / rounds));
  const byRound = cum.map((row) => { const out = new Float32Array(rounds); for (let r = 0; r < rounds; r++) { let s = 0; for (let j = 0; j < n; j++) s += row[j][r]; out[r] = s / n / (r + 1); } return out; });
  return { ids: [...strategyIds], rounds, samples, executionNoise, bins, cum, coop, cc, dd, matrix, byRound };
}