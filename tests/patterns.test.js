import { describe, it, expect } from './harness.js';
import { PATTERN_LIBRARY, evaluatePattern, STATUS_RANK, isPdOrdering } from '../site/js/lib/patterns.js';
import { PATTERN_IDS } from '../site/js/schemas/patterns.js';
import { COLLECTIONS } from '../site/js/schemas/index.js';
import { validate } from '../site/js/schemas/s.js';
import { lintAnalogyWording } from '../site/js/lib/language.js';
import { reviewed, clone, find } from './util.js';

const get = (id) => clone(find(reviewed().patternAssessments, id));

describe('Strategic Patterns: library', () => {
  it('covers every required pattern, each with required criteria', () => {
    expect(Object.keys(PATTERN_LIBRARY).sort()).toEqual([...PATTERN_IDS].sort());
    for (const p of Object.values(PATTERN_LIBRARY)) expect(p.conditions.some((c) => c.required)).toBe(true);
  });
  it('recognises only the T>R>P>S ordering as a Prisoner\'s Dilemma ordering', () => {
    expect(isPdOrdering(['DC', 'CC', 'DD', 'CD'])).toBe(true);
    expect(isPdOrdering(['CC', 'DC', 'DD', 'CD'])).toBe(false);
  });
});

describe('Strategic Patterns: fit, disconfirmation and abstention', () => {
  it('positive fixture: all required criteria met with a sourced fact -> possible fit, not an established finding', () => {
    const a = get('pa_fx_fishery_rpd');
    const ev = evaluatePattern(a);
    expect(ev.ceiling).toBe('possible_fit');
    expect(ev.problems).toEqual([]);
    expect(a.status).toBe('possible_fit');
    expect(a.reviewStatus).toBe('synthetic_fixture'); // never "reviewed analytical lens" without a real review
  });
  it('negative fixture: a contradicted PD condition caps the status at weak fit and offers alternatives', () => {
    const a = get('pa_fx_border_pd');
    const ev = evaluatePattern(a);
    expect(ev.ceiling).toBe('weak_fit');
    expect(a.status).toBe('weak_fit');
    expect(a.alternativePatterns.length).toBeGreaterThan(0);
    expect(ev.problems).toEqual([]);
  });
  it('insufficient-evidence fixture: abstains with a stated reason', () => {
    const a = get('pa_fx_registry_pd');
    const ev = evaluatePattern(a);
    expect(ev.abstain).toBe(true);
    expect(a.status).toBe('not_enough_evidence');
    expect(a.abstentionReason.length).toBeGreaterThan(20);
  });
  it('supports lenses beyond the Prisoner\'s Dilemma in the fixtures', () => {
    const patterns = new Set(reviewed().patternAssessments.map((a) => a.pattern));
    for (const p of ['principal_agent', 'externality', 'coordination_assurance', 'information_isolation', 'repeated_prisoners_dilemma']) expect(patterns.has(p)).toBe(true);
  });
  it('a status above the evidence ceiling is reported as a problem', () => {
    const a = get('pa_fx_border_pd');
    a.status = 'possible_fit';
    expect(evaluatePattern(a).problems.some((p) => /exceeds/.test(p))).toBe(true);
  });
  it('unknown required conditions cap at candidate pattern; too many unknowns force abstention', () => {
    const a = get('pa_fx_fishery_rpd');
    a.conditions.find((c) => c.conditionId === 'interaction_repeats').met = 'unknown';
    a.conditions.find((c) => c.conditionId === 'interaction_repeats').claimIds = [];
    expect(evaluatePattern(a).ceiling).toBe('candidate_pattern');
    for (const c of a.conditions) { if (c.conditionId !== 'multiple_actors') { c.met = 'unknown'; c.claimIds = []; } }
    const ev = evaluatePattern(a);
    expect(ev.abstain).toBe(true);
    expect(ev.ceiling).toBe('not_enough_evidence');
  });
  it('analytical estimates alone cannot reach possible fit', () => {
    const a = get('pa_fx_fishery_rpd');
    for (const c of a.conditions) c.basis = 'analytical_estimate';
    expect(evaluatePattern(a).ceiling).toBe('candidate_pattern');
  });
  it('flags a PD lens whose ordinal preferences contradict "defection is tempting"', () => {
    const a = get('pa_fx_fishery_rpd');
    a.ordinalPreferences[0].bestToWorst = ['CC', 'DC', 'DD', 'CD'];
    const ev = evaluatePattern(a);
    expect(ev.problems.some((p) => /ordinal preferences/.test(p))).toBe(true);
    expect(ev.ceiling).toBe('weak_fit');
  });
  it('a PD lens with fewer than two actors is rejected', () => {
    const a = get('pa_fx_fishery_rpd');
    a.actors = [a.actors[0]];
    expect(evaluatePattern(a).problems.some((p) => /two actors/.test(p))).toBe(true);
  });
  it('the fit indicator is a rubric count and says it is not a probability', () => {
    const ev = evaluatePattern(get('pa_fx_fishery_rpd'));
    expect(ev.indicator.text).toContain('not a probability');
    expect(ev.indicator.supported).toBe(6);
    expect(/%/.test(ev.indicator.text)).toBe(false);
  });
  it('schema: met/not-met conditions need cited claims, abstention needs a reason, reviewed lens needs approval', () => {
    const a = get('pa_fx_fishery_rpd');
    a.conditions[0].claimIds = [];
    expect(validate(COLLECTIONS.patternAssessments, a).ok).toBe(false);
    const b = get('pa_fx_registry_pd');
    b.abstentionReason = null;
    expect(validate(COLLECTIONS.patternAssessments, b).ok).toBe(false);
    const c = get('pa_fx_fishery_rpd');
    c.status = 'reviewed_analytical_lens';
    expect(validate(COLLECTIONS.patternAssessments, c).ok).toBe(false);
  });
  it('"Iron Curtain-like" wording is blocked unless an isolation lens is a possible fit or better', () => {
    const a = get('pa_fx_press_isolation_pending');
    a.headline = 'Iron Curtain-like restrictions';
    expect(lintAnalogyWording(a)).toHaveLength(1);
    const b = get('pa_fx_fishery_rpd');
    b.headline = 'An Iron Curtain-like fishery';
    expect(lintAnalogyWording(b)).toHaveLength(1);
    const c = get('pa_fx_press_isolation_pending');
    c.status = 'possible_fit'; c.headline = 'Iron Curtain-like restrictions';
    expect(lintAnalogyWording(c)).toHaveLength(0);
  });
  it('status ranking puts abstention lowest and reviewed lens highest', () => {
    expect(STATUS_RANK[0]).toBe('not_enough_evidence');
    expect(STATUS_RANK.at(-1)).toBe('reviewed_analytical_lens');
  });
});
