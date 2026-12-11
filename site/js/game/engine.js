// Iterated Prisoner's Dilemma teaching engine. Deterministic given a seed. Plain JS, browser-safe.
// Isolated: imports only the generic validator and the simulation schema.
import { SIM_NAMESPACE, ENGINE_VERSION, SIM_DISCLAIMER } from './schema.js';

export const DEFAULT_PAYOFFS = Object.freeze({ T: 5, R: 3, P: 1, S: 0 });

export const STRATEGIES = [
  { namespace: SIM_NAMESPACE, id: 'always_cooperate', short: 'Always cooperate', blurb: 'Always plays nice, whatever happens.', family: 'pushover', color: '#5ce1ff', icon: 'M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 11c0 5.5-7 10-7 10z', label: 'Always cooperate', description: 'Plays "cooperate" every round regardless of what the other player does.', simplification: 'A fixed rule used for teaching; not a description of any real actor.' },
  { namespace: SIM_NAMESPACE, id: 'always_defect', short: 'Always defect', blurb: 'Always takes the quick win.', family: 'aggressor', color: '#ff6fb1', icon: 'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z', label: 'Always defect', description: 'Plays "defect" every round. "Defect" is a model action label, not a moral judgment.', simplification: 'A fixed rule used for teaching; not a description of any real actor.' },
  { namespace: SIM_NAMESPACE, id: 'tit_for_tat', short: 'Tit-for-tat', blurb: 'Starts nice, then copies the other side.', family: 'reciprocator', color: '#ffc861', icon: 'M4 9h13M13 5l4 4-4 4M20 15H7M11 11l-4 4 4 4', label: 'Tit-for-tat', description: 'Cooperates first, then repeats what it believes the other player did last round.', simplification: 'Reciprocity reduced to one rule. Real decisions involve many more factors.' },
  { namespace: SIM_NAMESPACE, id: 'generous_tit_for_tat', short: 'Generous tit-for-tat', blurb: 'Like tit-for-tat, but sometimes forgives.', family: 'reciprocator', color: '#7cf2b0', icon: 'M4 8h12M12 4l4 4-4 4M20 14H8M12 10l-4 4 4 4M19 4v3M17.5 5.5h3', label: 'Generous tit-for-tat', description: 'Like tit-for-tat, but after a perceived defection it still cooperates with a set "generosity" probability.', simplification: 'Forgiveness modelled as a single probability.' },
  { namespace: SIM_NAMESPACE, id: 'grim_trigger', short: 'Grim trigger', blurb: 'Nice until betrayed once, then never again.', family: 'reciprocator', color: '#b9a3ff', icon: 'M6 11V8a6 6 0 0 1 12 0v3M5 11h14v10H5zM12 15v3', label: 'Grim trigger', description: 'Cooperates until it perceives one defection, then defects for the rest of the run (permanent retaliation).', simplification: 'An extreme retaliation rule used to illustrate the shadow of the future.' },
  { namespace: SIM_NAMESPACE, id: 'win_stay_lose_shift', short: 'Win-stay, lose-shift', blurb: 'Keeps a move that paid, switches after one that did not.', family: 'reciprocator', color: '#ff9d5c', icon: 'M20 8a8 8 0 0 0-14-3M4 4v4h4M4 16a8 8 0 0 0 14 3M20 20v-4h-4', label: 'Win-stay, lose-shift', description: 'Cooperates when both players made the same move last round (both cooperated, or both defected) and defects when they differed: it repeats a move that paid well and switches after one that did not.', simplification: 'A one-rule learner (also called Pavlov); a teaching model, not a description of any real actor.' },
  { namespace: SIM_NAMESPACE, id: 'contrite_tit_for_tat', short: 'Apologising tit-for-tat', blurb: 'Copies the other side, but apologises for its own slips.', family: 'reciprocator', color: '#c6f26b', icon: 'M4 20c6 0 12-4 16-14-8 1-14 5-16 14zM8 16l6-6', label: 'Apologising tit-for-tat', description: 'Like tit-for-tat, but when it was the one that defected without being provoked, it cooperates next round and accepts the answer instead of answering it, so one slip does not start an endless echo of revenge.', simplification: 'Apology and de-escalation reduced to one rule (after Boyd, 1989). Real apologies are costly and can be doubted.' },
  { namespace: SIM_NAMESPACE, id: 'tit_for_two_tats', short: 'Trust but verify', blurb: 'Waits for a second hostile act before answering.', family: 'reciprocator', color: '#6f8cff', icon: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', label: 'Trust but verify', description: 'Cooperates unless the other side defected in each of the last two rounds: it needs the evidence repeated before it retaliates (tit-for-two-tats).', simplification: 'Verification reduced to waiting one extra round. Real verification costs time and can be fooled.' },
  { namespace: SIM_NAMESPACE, id: 'prober', short: 'Tests the limits', blurb: 'Pushes to see how far it can go, then adapts.', family: 'aggressor', color: '#ff5f5f', icon: 'M12 3v4M12 17v4M3 12h4M17 12h4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', label: 'Tests the limits', description: 'Defects first, cooperates once, then looks at the answer: if the other side ever defected after the first round it plays tit-for-tat from then on, otherwise it keeps defecting every other round (probing and salami tactics).', simplification: 'Probing reduced to a fixed script, a teaching model for testing red lines; not a description of any real actor.' },
  { namespace: SIM_NAMESPACE, id: 'random', short: 'Random', blurb: 'Flips a coin every round.', family: 'erratic', color: '#c9d3e0', icon: 'M5 5h14v14H5zM9 9h.01M15 15h.01M9 15h.01M15 9h.01M12 12h.01', label: 'Random / noisy', description: 'Cooperates with a fixed probability each round, independent of history.', simplification: 'Randomness stands in for unmodelled behaviour; it is not a claim that real actors behave randomly.' },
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
    case 'contrite_tit_for_tat': {
      if (!last) return 'C';
      const prev = history[history.length - 2];
      // my last defection came out of the blue (the other side had been cooperating) and the other side answered it: take the answer, then cooperate
      if (last.theirPerceived === 'D' && prev && prev.mine === 'D' && prev.theirPerceived === 'C') return 'C';
      return last.theirPerceived;
    }
    case 'tit_for_two_tats': { const n = history.length; return n >= 2 && history[n - 1].theirPerceived === 'D' && history[n - 2].theirPerceived === 'D' ? 'D' : 'C'; }
    case 'prober': {
      const n = history.length;
      if (n === 0) return 'D';
      if (n === 1) return 'C';
      for (let i = 1; i < n; i++) if (history[i].theirPerceived === 'D') return last.theirPerceived;   // answered the probe: tit-for-tat from now on
      return n % 2 === 0 ? 'D' : 'C';
    }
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
export function evolve(matrix, generations = 80, start = null, mutation = 0, assortment = 0) {
  const n = matrix.length;
  let x = start ? [...start] : Array.from({ length: n }, () => 1 / n);
  const history = [x];
  const lowest = Math.min(...matrix.flat()), offset = lowest < 0.1 ? 0.1 - lowest : 0;   // penalties can make scores negative: shift so every fitness stays positive
  for (let g = 0; g < generations; g++) {
    const fit = matrix.map((row, i) => offset + (1 - assortment) * row.reduce((acc, v, j) => acc + v * x[j], 0) + assortment * row[i]);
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
export function runField(strategyIds, { rounds = 1000, executionNoise = 0, perceptionError = 0, enforcement = null, payoffs = null, samples = 12, seed = 1, bins = 100 } = {}) {
  const n = strategyIds.length;
  bins = Math.min(bins, rounds);
  const base = defaultScenario({ rounds, executionNoise, perceptionError, continuationProbability: null, ...(enforcement ? { enforcement } : {}), ...(payoffs ? { payoffs } : {}) });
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

// ---- real-world conditions ----
// Each scenario changes one thing about the world and asks the same question: which strategy takes over a population of all of them?
// `rounds` is how long each pair of players meets, `executionNoise` the share of moves that go wrong by accident, `perceptionError` the share of
// moves the other side misreads, `enforcement` a referee that penalises a detected defection, `assortment` how much more often players meet their own kind.
// `expected` is what the simulation shows today (tests keep it honest): the winning strategy id, or `family` when a whole family wins together.
export const SCENARIOS = [
  { id: 'stable', title: 'Long and stable', icon: 'M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4', rounds: 1000, expected: { family: 'reciprocator' },
    example: 'Neighbours and trade partners who deal with each other every week for years.',
    why: 'Everyone who starts nice and answers hostility holds its ground, so the nice, firm strategies take over together. Pushovers and aggressors fade.' },
  { id: 'no_future', title: 'No second meeting', icon: 'M12 3v18M5 8l7-5 7 5M7 21h10', rounds: 2, expected: { strategy: 'always_defect' },
    example: 'A last summit, an outgoing leader, a treaty about to expire, a one-off crisis.',
    why: 'With no tomorrow in which to punish a betrayal, the quick win pays: Always defect takes over almost everything.' },
  { id: 'referee', title: 'No second meeting, but a referee', icon: 'M12 3v18M4 7h16M6 7l-3 7a3 3 0 0 0 6 0zM18 7l-3 7a3 3 0 0 0 6 0z', rounds: 2, enforcement: { detectionProbability: 0.9, penalty: 4 }, expected: { family: 'reciprocator', aggressorsGone: true },
    example: 'Sanctions, a court or an arbitration panel that reliably penalises a breach.',
    why: 'When a breach reliably costs more than it gains, defecting stops paying even in a one-off meeting, and the aggressors disappear.' },
  { id: 'accidents', title: 'Accidents and incidents', icon: 'M3 14h7l2-8 2 8h7', rounds: 1000, executionNoise: 0.05, expected: { strategy: 'contrite_tit_for_tat' },
    example: 'A stray missile, a border incident, an official\u2019s slip that the other side answers in kind.',
    why: 'Strategies that answer every slight in kind get locked into feuds. The one that apologises for its own slips, and then accepts the answer, climbs out.' },
  { id: 'intel', title: 'Bad intelligence', icon: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM9 9l6 6M15 9l-6 6', rounds: 1000, perceptionError: 0.05, expected: { strategy: 'tit_for_two_tats' },
    example: 'A rumour, a mistranslated statement, disinformation: the other side did not do it, but you believe it did.',
    why: 'Waiting for a second sign before answering keeps a false alarm from starting a spiral, so Trust but verify takes over.' },
  { id: 'courts_fog', title: 'Strong courts, foggy world', icon: 'M4 20h16M6 20V10M12 20V10M18 20V10M3 10l9-6 9 6', rounds: 1000, executionNoise: 0.05, enforcement: { detectionProbability: 0.9, penalty: 4 }, expected: { strategy: 'always_cooperate' },
    example: 'A rules-based order whose panels judge breaches, so that no one has to retaliate for themselves.',
    why: 'When a referee punishes real breaches, retaliating on your own only creates echoes, and the trusting strategies come out ahead.' },
  { id: 'alliance', title: 'A tight alliance, foggy world', icon: 'M8 12a4 4 0 1 0 0-.01M16 12a4 4 0 1 0 0-.01', rounds: 1000, executionNoise: 0.05, assortment: 0.4, expected: { strategy: 'win_stay_lose_shift' },
    example: 'A bloc whose members deal mostly with each other, with the occasional misunderstanding.',
    why: 'Inside a group that mostly meets its own kind, the strategy that repairs a mistake fastest takes over: Win-stay, lose-shift is back on track two rounds after a slip.' },
];
export const GENERATIONS = 120, NEWCOMERS = 0.01;

// Plays one scenario: a long round-robin of every strategy against every strategy, then the population contest on top of the scores.
export function runScenario(sc, strategyIds = STRATEGIES.map((s) => s.id), { samples = 24, generations = GENERATIONS, newcomers = NEWCOMERS } = {}) {
  const field = runField(strategyIds, { rounds: sc.rounds ?? 1000, executionNoise: sc.executionNoise ?? 0, perceptionError: sc.perceptionError ?? 0, enforcement: sc.enforcement ?? null, samples });
  const hist = evolve(field.matrix, generations, null, newcomers, sc.assortment ?? 0);
  const fin = hist[generations];
  const order = fin.map((_, i) => i).sort((a, b) => fin[b] - fin[a]);
  const families = {};
  strategyIds.forEach((id, i) => { const f = STRATEGIES.find((s) => s.id === id)?.family ?? 'other'; families[f] = (families[f] ?? 0) + fin[i]; });
  return { field, hist, order, champion: order[0], clear: fin[order[0]] >= 1.3 * fin[order[1]], families };
}
