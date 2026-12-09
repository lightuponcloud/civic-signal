import { describe, it, expect } from './harness.js';
import { validate } from '../site/js/schemas/s.js';
import { COLLECTIONS } from '../site/js/schemas/index.js';
import { reviewed, clone, find } from './util.js';
import { checkIntegrity, errorsOnly } from '../site/js/lib/integrity.js';
import { GameScenario } from '../site/js/game/schema.js';
import { defaultScenario } from '../site/js/game/engine.js';

const ok = (name, rec) => validate(COLLECTIONS[name], rec);

describe('schema validation', () => {
  it('every reviewed-store record validates against its schema and the whole store has no integrity errors', () => {
    const errs = errorsOnly(checkIntegrity(reviewed()));
    expect(errs.map((e) => `${e.collection}/${e.id}: ${e.message}`)).toEqual([]);
  });

  it('is strict: unknown fields (e.g. an invented numeric payoff) are rejected', () => {
    const d = reviewed();
    const pa = clone(find(d.patternAssessments, 'pa_fx_fishery_rpd'));
    expect(ok('patternAssessments', pa).ok).toBe(true);
    pa.payoffs = { T: 5, R: 3, P: 1, S: 0 };
    const r = ok('patternAssessments', pa);
    expect(r.ok).toBe(false);
    expect(r.issues[0].message).toContain('unknown field');
  });

  it('rejects malformed ids, dates and timestamps', () => {
    const d = reviewed();
    const e = clone(d.entities[0]);
    e.id = 'Bad Id!';
    expect(ok('entities', e).ok).toBe(false);
    const a = clone(find(d.actions, 'act_fx_intro'));
    a.date = '2025-02-30';
    expect(ok('actions', a).ok).toBe(false);
    const c = clone(d.claims[0]);
    c.createdAt = '2026-12-08';
    expect(ok('claims', c).ok).toBe(false);
  });

  it('requires a source reference on fact claims', () => {
    const c = clone(find(reviewed().claims, 'cl_fx_promise'));
    c.sourceRefs = [];
    expect(ok('claims', c).issues.some((i) => /source reference/.test(i.message))).toBe(true);
  });

  it('caps excerpts so sources are linked and quoted briefly', () => {
    const c = clone(find(reviewed().claims, 'cl_fx_promise'));
    c.sourceRefs[0].excerpt = 'x'.repeat(301);
    expect(ok('claims', c).ok).toBe(false);
  });

  it('keeps fixture and live classes honest', () => {
    const d = reviewed();
    const fx = clone(d.entities[0]);
    fx.reviewStatus = 'approved';
    expect(ok('entities', fx).ok).toBe(false);
    const live = clone(d.entities[0]);
    live.dataClass = 'live';
    expect(ok('entities', live).ok).toBe(false); // still marked synthetic_fixture
  });

  it('fixture sources must use the reserved .invalid TLD and live sources must not', () => {
    const d = reviewed();
    const s = clone(d.sources[0]);
    s.url = 'https://example.org/real';
    expect(ok('sources', s).ok).toBe(false);
    const live = clone(d.sources[0]);
    live.dataClass = 'live'; live.reviewStatus = 'unreviewed';
    expect(ok('sources', live).ok).toBe(false);
  });

  it('refuses simulation-namespace records in real-world collections and vice versa', () => {
    const d = reviewed();
    const sim = clone(d.entities[0]);
    sim.namespace = 'simulation';
    expect(ok('entities', sim).ok).toBe(false);
    const scn = clone(defaultScenario());
    expect(validate(GameScenario, scn).ok).toBe(true);
    scn.namespace = 'real_world';
    expect(validate(GameScenario, scn).ok).toBe(false);
  });

  it('provider registry: every real provider is candidate/unverified; credentials are names, not values', () => {
    const live = reviewed().providers.filter((p) => p.dataClass === 'live');
    expect(live.length).toBeGreaterThan(9);
    for (const p of live) {
      expect(p.providerStatus).toBe('candidate');
      expect(p.verifiedOn).toBe(null);
      expect(p.termsUrl).toBe(null);
      expect(p.apiOrDownloadUrl).toBe(null);
      expect(p.publicDisplayAllowed).toBe(false);
      if (p.credentialEnvVar) expect(p.credentialEnvVar).toMatch(/^[A-Z][A-Z0-9_]+$/);
    }
    const gdelt = find(live, 'prov_gdelt');
    expect(gdelt.classification).toBe('discovery_only');
    expect(find(live, 'prov_acled').redistribution).toBe('restricted');
  });

  it('defines every entity named in the task', () => {
    for (const name of ['providers', 'sources', 'claims', 'officials', 'actions', 'commitments', 'commitmentAssessments', 'entities', 'agreements', 'conflicts', 'coverageAssessments', 'strategicCases', 'patternAssessments', 'patternEvidence', 'watchSignals', 'forecasts', 'forecastRevisions', 'resolutions', 'knowledgeNodes', 'knowledgeEdges', 'reviewDecisions', 'corrections']) {
      expect(typeof COLLECTIONS[name]).toBe('function');
    }
  });

  it('action attribution rules: tenure outcomes are not actions; direct action needs counterevidence or other actors', () => {
    const d = reviewed();
    const a = clone(find(d.actions, 'act_fx_loss'));
    a.actionType = 'implemented';
    expect(ok('actions', a).ok).toBe(false);
    const b = clone(find(d.actions, 'act_fx_intro'));
    b.counterevidence = []; b.otherRelevantActors = [];
    expect(ok('actions', b).ok).toBe(false);
  });
});
