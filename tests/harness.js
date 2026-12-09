// Tiny dependency-free test harness (browser or any ES-module runtime).
const suites = [];
let current = null;

export const describe = (name, fn) => { current = { name, tests: [] }; suites.push(current); fn(); current = null; };
export const it = (name, fn) => current.tests.push({ name, fn });

export class AssertionError extends Error {}
const fmt = (v) => { try { return JSON.stringify(v); } catch { return String(v); } };

export const expect = (actual) => {
  const m = matchers(actual);
  const not = {};
  for (const [k, fn] of Object.entries(m)) {
    if (k === 'rejects') continue;
    not[k] = (...a) => {
      let threw = false;
      try { fn(...a); } catch (e) { if (e instanceof AssertionError) threw = true; else throw e; }
      if (!threw) throw new AssertionError(`expected ${fmt(actual)} NOT to satisfy ${k}(${a.map(fmt).join(', ')})`);
    };
  }
  return { ...m, not };
};

const matchers = (actual) => ({
  toBe: (e) => { if (!Object.is(actual, e)) throw new AssertionError(`expected ${fmt(actual)} to be ${fmt(e)}`); },
  toEqual: (e) => { if (fmt(actual) !== fmt(e)) throw new AssertionError(`expected ${fmt(actual)} to equal ${fmt(e)}`); },
  toBeTruthy: () => { if (!actual) throw new AssertionError(`expected ${fmt(actual)} to be truthy`); },
  toBeFalsy: () => { if (actual) throw new AssertionError(`expected ${fmt(actual)} to be falsy`); },
  toContain: (e) => { if (!actual?.includes?.(e)) throw new AssertionError(`expected ${fmt(actual)} to contain ${fmt(e)}`); },
  toMatch: (re) => { if (!re.test(actual)) throw new AssertionError(`expected ${fmt(actual)} to match ${re}`); },
  toBeGreaterThan: (e) => { if (!(actual > e)) throw new AssertionError(`expected ${actual} > ${e}`); },
  toBeCloseTo: (e, d = 6) => { if (Math.abs(actual - e) > 10 ** -d) throw new AssertionError(`expected ${actual} ~ ${e}`); },
  toHaveLength: (n) => { if (actual?.length !== n) throw new AssertionError(`expected length ${actual?.length} to be ${n}`); },
  toThrow: (re) => {
    let threw = false; let msg = '';
    try { actual(); } catch (e) { threw = true; msg = String(e.message); }
    if (!threw) throw new AssertionError('expected function to throw');
    if (re && !re.test(msg)) throw new AssertionError(`expected error "${msg}" to match ${re}`);
  },
  rejects: async (re) => {
    let threw = false; let msg = '';
    try { await actual(); } catch (e) { threw = true; msg = String(e.message); }
    if (!threw) throw new AssertionError('expected promise to reject');
    if (re && !re.test(msg)) throw new AssertionError(`expected rejection "${msg}" to match ${re}`);
  },
});

export async function runAll() {
  const results = [];
  for (const s of suites) {
    for (const t of s.tests) {
      try { await t.fn(); results.push({ suite: s.name, name: t.name, ok: true }); }
      catch (e) { results.push({ suite: s.name, name: t.name, ok: false, error: String(e.stack || e.message).split('\n').slice(0, 3).join(' | ') }); }
    }
  }
  return results;
}
