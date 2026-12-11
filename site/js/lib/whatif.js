// "What if one side changed its strategy?" A small, transparent model fitted to the real record of a pair of countries.
// Each side is described by four numbers: how often it cooperates in the next week after each of the four things that can have happened last week
// (both cooperated, only it cooperated, only the other cooperated, neither). The model replays the next year week by week. It is a model of
// media-coded behaviour, not a forecast of events, and it assumes the other side keeps reacting the way it has reacted before.
// Pure functions: no DOM, no network. The same inputs always give the same results (seeded random numbers).

export const STATES = ['CC', 'CD', 'DC', 'DD'];                       // joint state (side A, side B): C = cooperative week, D = not
export const STATE_NAMES = ['both cooperating', 'A cooperating, B not', 'B cooperating, A not', 'both in conflict'];
const A_INDEX = [0, 1, 2, 3];                                         // A's view of the joint state: (own, other)
const B_INDEX = [0, 2, 1, 3];                                         // B's view of the same joint state

// Strategies as "probability of cooperating next week" after (own, other) = CC, CD, DC, DD in the last week.
export const STRATEGIES = [
  { id: 'measured', label: 'As measured', blurb: 'Keeps reacting the way it has in the real record.' },
  { id: 'always_cooperate', label: 'Always cooperate', vec: [1, 1, 1, 1], blurb: 'Cooperates every week, whatever the other side does.' },
  { id: 'always_defect', label: 'Always defect', vec: [0, 0, 0, 0], blurb: 'Never cooperates.' },
  { id: 'tit_for_tat', label: 'Tit-for-tat', vec: [1, 0, 1, 0], blurb: 'Copies what the other side did last week.' },
  { id: 'generous_tit_for_tat', label: 'Generous tit-for-tat', vec: [1, 1 / 3, 1, 1 / 3], blurb: 'Copies the other side, but forgives a third of the time.' },
  { id: 'win_stay_lose_shift', label: 'Win-stay, lose-shift', vec: [1, 0, 0, 1], blurb: 'Repeats last week if both sides did the same, switches if not.' },
  { id: 'grim_trigger', label: 'Grim trigger', vec: [1, 0, 0, 0], blurb: 'Cooperates only if both cooperated last week (a memory-one version of "never forgive").' },
];
export const strategy = (id) => STRATEGIES.find((s) => s.id === id);

export function makeRng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function normal(rng) { let u = 0, v = 0; while (u === 0) u = rng(); while (v === 0) v = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
function gamma(shape, rng) {                                          // Marsaglia and Tsang
  if (shape < 1) return gamma(shape + 1, rng) * Math.pow(rng(), 1 / shape);
  const d = shape - 1 / 3, c = 1 / Math.sqrt(9 * d);
  for (;;) { let x, v; do { x = normal(rng); v = 1 + c * x; } while (v <= 0); v = v * v * v; const u = rng(); if (u < 1 - 0.0331 * x ** 4 || Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v; }
}
const beta = (a, b, rng) => { const x = gamma(a, rng), y = gamma(b, rng); return x / (x + y); };

// ---- what the real record says about one side ----
const PRIOR = 2;                                                       // pseudo-weeks pulling a sparsely observed reaction toward the side's overall cooperation rate
export const measuredVec = (side) => side.n.map((n, i) => (side.c[i] + PRIOR * side.m) / (n + PRIOR));
export const sampleMeasured = (side, rng) => side.n.map((n, i) => beta(side.c[i] + PRIOR * side.m + 1e-6, n - side.c[i] + PRIOR * (1 - side.m) + 1e-6, rng));

export function transitionMatrix(pa, pb) {
  return [0, 1, 2, 3].map((s) => {
    const a = pa[A_INDEX[s]], b = pb[B_INDEX[s]];
    return [a * b, a * (1 - b), (1 - a) * b, (1 - a) * (1 - b)];
  });
}
export const step = (dist, P) => [0, 1, 2, 3].map((j) => dist.reduce((acc, p, i) => acc + p * P[i][j], 0));
export function evolveDistribution(start, P, weeks) {
  const out = [start.slice()];
  for (let t = 0; t < weeks; t++) out.push(step(out[t], P));
  return out;
}
export function stationary(P, iters = 4000) {
  let d = [0.25, 0.25, 0.25, 0.25];
  for (let i = 0; i < iters; i++) d = step(d, P);
  return d;
}
export const startDistribution = (state) => [0, 1, 2, 3].map((i) => (i === state ? 1 : 0));

const quantile = (sorted, q) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(q * (sorted.length - 1))))];
const summarize = (xs) => { const s = [...xs].sort((a, b) => a - b); return { mean: xs.reduce((a, b) => a + b, 0) / xs.length, lo: quantile(s, 0.1), hi: quantile(s, 0.9) }; };

/**
 * Replays `weeks` weeks `runs` times. A side with the "measured" strategy draws its reaction numbers from what the data support
 * (so the ranges include how little data there is); a side with a named strategy plays that rule exactly.
 * Returns weeks spent in each joint state (mean and 80% range), the chance of a thaw (4 cooperative weeks in a row) and the week-by-week average.
 */
export function simulate({ sideA, sideB, stratA = 'measured', stratB = 'measured', start, weeks = 52, runs = 1500, seed = 1 }) {
  const rng = makeRng(seed);
  const counts = [[], [], [], []];
  const perWeek = Array.from({ length: weeks + 1 }, () => [0, 0, 0, 0]);
  let thaw = 0;
  for (let r = 0; r < runs; r++) {
    const va = stratA === 'measured' ? sampleMeasured(sideA, rng) : strategy(stratA).vec;
    const vb = stratB === 'measured' ? sampleMeasured(sideB, rng) : strategy(stratB).vec;
    let s = start, streak = 0, hit = false;
    const c = [0, 0, 0, 0];
    perWeek[0][s]++;
    for (let t = 1; t <= weeks; t++) {
      const pa = va[A_INDEX[s]], pb = vb[B_INDEX[s]];
      const a = rng() < pa ? 0 : 1, b = rng() < pb ? 0 : 1;           // 0 cooperate, 1 conflict
      s = a * 2 + b;
      c[s]++; perWeek[t][s]++;
      streak = s === 0 ? streak + 1 : 0;
      if (streak >= 4) hit = true;
    }
    for (let i = 0; i < 4; i++) counts[i].push(c[i]);
    if (hit) thaw++;
  }
  return { weeks, runs, states: counts.map(summarize), thaw: thaw / runs, perWeek: perWeek.map((row) => row.map((x) => x / runs)) };
}

// Expected weeks in mutual cooperation / mutual conflict for every pair of strategies (uses the average measured reaction, so it is fast and deterministic).
export function strategyGrid({ sideA, sideB, start, weeks = 52 }) {
  const vec = (side, id) => (id === 'measured' ? measuredVec(side) : strategy(id).vec);
  return STRATEGIES.map((sa) => STRATEGIES.map((sb) => {
    const dist = evolveDistribution(startDistribution(start), transitionMatrix(vec(sideA, sa.id), vec(sideB, sb.id)), weeks).slice(1);
    return { cc: dist.reduce((a, d) => a + d[0], 0), dd: dist.reduce((a, d) => a + d[3], 0) };
  }));
}

// Plain-language comparison of a what-if with the baseline. "Clear" only if the 80% ranges of the two do not overlap.
// A side that simply cooperates unconditionally removes mutual conflict by definition, so the verdict looks at real mutual cooperation first
// and calls out the case where conflict is only turned into one-sided cooperation (one side giving, the other not answering).
export function compare(base, scen) {
  const dd = { b: base.states[3], s: scen.states[3] }, cc = { b: base.states[0], s: scen.states[0] };
  const one = (r) => r.states[1].mean + r.states[2].mean;
  const ddDelta = dd.s.mean - dd.b.mean, ccDelta = cc.s.mean - cc.b.mean, oneDelta = one(scen) - one(base);
  const clearCC = cc.s.hi < cc.b.lo || cc.s.lo > cc.b.hi, clearDD = dd.s.hi < dd.b.lo || dd.s.lo > dd.b.hi;
  let verdict = 'barely changes';
  if (ccDelta >= 4 && clearCC) verdict = 'helps clearly';
  else if (ccDelta >= 2) verdict = 'helps a little';
  else if (oneDelta >= 8 && ddDelta <= -4) verdict = 'turns conflict into one-sided cooperation';
  else if ((ddDelta >= 4 && clearDD) || (ccDelta <= -4 && clearCC)) verdict = 'makes things worse';
  else if (ddDelta >= 2 || ccDelta <= -2) verdict = 'worsens a little';
  return { verdict, ddDelta, ccDelta, oneDelta, thawDelta: scen.thaw - base.thaw, clear: clearDD || clearCC };
}
// How well does the fitted model describe the record it was fitted to? Compares the long-run share of weeks in each state with the observed shares.
export function modelCheck(calib) {
  const P = transitionMatrix(measuredVec(calib.sideA), measuredVec(calib.sideB));
  const model = stationary(P);
  const error = calib.observed.reduce((acc, o, i) => acc + Math.abs(o - model[i]), 0) / 2;   // total variation distance, 0 to 1
  return { model, observed: calib.observed, error };
}
export const lowData = (side) => side.n.map((n) => n < 8);
