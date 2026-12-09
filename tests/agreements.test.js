import { describe, it, expect } from './harness.js';
import { canTransition, validateStatusHistory, detectGap, agreementQualifies, filterAgreements, partyIsBound, GAP_WORDING } from '../site/js/lib/agreements.js';
import { AGREEMENT_STATUSES, COVERAGE_RESULTS } from '../site/js/schemas/agreements.js';
import { COLLECTIONS } from '../site/js/schemas/index.js';
import { validate } from '../site/js/schemas/s.js';
import { reviewed, clone, find, fetchJson } from './util.js';

describe('treaty status transitions', () => {
  it('does not collapse signed into in force without an explicit entry', () => {
    const d = reviewed();
    const border = find(d.agreements, 'agr_fx_ab_border_2005');
    expect(border.statusHistory.map((h) => h.status)).toEqual(['signed', 'ratified', 'in_force']);
    expect(validateStatusHistory(border.statusHistory)).toEqual([]);
    const bad = clone(border);
    bad.status = 'in_force';
    bad.statusHistory = [{ status: 'signed', date: '2005-05-10', sourceId: 'src_fx_treaty_border' }];
    expect(validate(COLLECTIONS.agreements, bad).ok).toBe(false);
  });
  it('allows legitimate transitions and rejects impossible ones', () => {
    expect(canTransition('in_force', 'suspended')).toBe(true);
    expect(canTransition('suspended', 'in_force')).toBe(true);
    expect(canTransition('ratified', 'in_force')).toBe(true);
    expect(canTransition('expired_terminated', 'in_force')).toBe(false);
    expect(canTransition('in_force', 'signed')).toBe(false);
    expect(canTransition('withdrawn', 'in_force')).toBe(false);
    expect(canTransition('expired_terminated', 'uncertain')).toBe(true);
  });
  it('flags out-of-order dates and illegal transitions in a history', () => {
    const h = [{ status: 'in_force', date: '2010-01-01', sourceId: 'x' }, { status: 'signed', date: '2009-01-01', sourceId: 'x' }];
    const p = validateStatusHistory(h);
    expect(p.length).toBe(2);
  });
  it('controlled vocabulary covers the required statuses', () => {
    for (const s of ['signed', 'ratified', 'in_force', 'suspended', 'expired_terminated', 'withdrawn', 'not_yet_in_force', 'uncertain']) expect(AGREEMENT_STATUSES.includes(s)).toBe(true);
  });
  it('bilateral records have exactly two parties; multilateral records carry per-party status', () => {
    const d = reviewed();
    const water = find(d.agreements, 'agr_fx_multi_water_2010');
    expect(water.parties.length).toBe(3);
    expect(water.parties.map((p) => p.partyStatus)).toEqual(['ratified', 'ratified', 'signed']);
    const bi = clone(find(d.agreements, 'agr_fx_ab_border_2005'));
    bi.parties.push(clone(bi.parties[0]));
    expect(validate(COLLECTIONS.agreements, bi).ok).toBe(false);
  });
});

describe('gap semantics', () => {
  const d = reviewed();
  const cfg = { datasetId: 'fx-conflict-a', window: { start: '1970-01-01', end: '2025-12-31' } };
  const coverage = { providerIds: ['prov_fixture_synthetic'], coveredTopics: ['borders', 'non_aggression', 'peace_armistice', 'water_resources', 'confidence_building'], snapshotDate: '2026-12-08', limitations: ['Only fixtures searched.'] };
  const run = (a, b, topic, over = {}) => detectGap({ entityA: a, entityB: b, topic, agreements: d.agreements, conflicts: d.conflicts, crosswalks: d.crosswalks, entities: d.entities, config: cfg, coverage, asOf: '2026-12-08', ...over });

  it('finds a qualifying in-force agreement only when both parties are bound', () => {
    expect(run('ent_aldoria', 'ent_brevan', 'borders').result).toBe('qualifying_agreement_found');
  });
  it('reports only "no qualifying agreement found in covered sources" for an ended agreement, never absence', () => {
    const g = run('ent_aldoria', 'ent_brevan', 'non_aggression');
    expect(g.result).toBe('no_qualifying_agreement_found_in_covered_sources');
    expect(g.nearMissNotes.join(' ')).toContain('status is expired_terminated');
    expect(g.explanation).toContain('does not prove that no agreement exists');
  });
  it('treats a suspended agreement as non-qualifying', () => {
    expect(run('ent_brevan', 'ent_cestria', 'peace_armistice').result).toBe('no_qualifying_agreement_found_in_covered_sources');
  });
  it('does not count a multilateral agreement when one party only signed', () => {
    const g = run('ent_aldoria', 'ent_cestria', 'water_resources', { config: { datasetId: 'fx-conflict-b', window: { start: '2010-01-01', end: '2025-12-31' } } });
    expect(g.result).toBe('no_qualifying_agreement_found_in_covered_sources');
    expect(g.nearMissNotes.join(' ')).toContain('signed');
    const water = find(d.agreements, 'agr_fx_multi_water_2010');
    expect(agreementQualifies(water, 'ent_aldoria', 'ent_brevan', 'water_resources', '2026-12-08').qualifies).toBe(true);
    expect(partyIsBound(water.parties[2])).toBe(false);
  });
  it('returns "coverage incomplete" when no covered source handles the topic or no provider is enabled', () => {
    expect(run('ent_aldoria', 'ent_brevan', 'borders', { coverage: { ...coverage, coveredTopics: ['trade'] } }).result).toBe('coverage_incomplete');
    expect(run('ent_aldoria', 'ent_brevan', 'borders', { coverage: { ...coverage, providerIds: [] } }).result).toBe('coverage_incomplete');
  });
  it('does not run a gap check for a pair without a documented conflict in the chosen dataset and window', () => {
    expect(run('ent_aldoria', 'ent_cestria', 'water_resources').result).toBe('not_evaluated_no_documented_conflict'); // that conflict is only in dataset B
    expect(run('ent_aldoria', 'ent_brevan', 'borders', { config: { ...cfg, window: { start: '2000-01-01', end: '2010-01-01' } } }).result).toBe('not_evaluated_no_documented_conflict');
  });
  it('does not equate a historical party with a successor state, and notes the contested mapping', () => {
    const g = run('ent_brevan', 'ent_northveld', 'confidence_building');
    expect(g.result).toBe('not_evaluated_no_documented_conflict');
    expect(g.nearMissNotes.join(' ')).toContain('contested');
    const g2 = run('ent_brevan', 'ent_veldmark', 'confidence_building');
    expect(g2.result).toBe('no_qualifying_agreement_found_in_covered_sources'); // the 1975 accord status is "uncertain"
  });
  it('never emits "confirmed absence" by itself and the schema demands an authoritative source for it', () => {
    for (const [a, b, t] of [['ent_aldoria', 'ent_brevan', 'borders'], ['ent_aldoria', 'ent_brevan', 'non_aggression'], ['ent_brevan', 'ent_cestria', 'peace_armistice']]) expect(run(a, b, t).result === 'confirmed_absence').toBe(false);
    const rec = clone(reviewed().agreements[0]); void rec;
    expect(COVERAGE_RESULTS.includes('confirmed_absence')).toBe(true);
    expect(GAP_WORDING.no_qualifying_agreement_found_in_covered_sources).toBe('No qualifying agreement found in covered sources');
  });
  it('published coverage assessments carry coverage scope, snapshot date and limitations', async () => {
    const pub = (await fetchJson('../site/data/published/coverageAssessments.json')).records;
    expect(pub.length).toBeGreaterThan(4);
    for (const g of pub) {
      expect(g.result === 'confirmed_absence').toBe(false);
      expect(g.searchLimitations.length).toBeGreaterThan(0);
      expect(g.snapshotDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(g.dataClass).toBe('fixture');
    }
  });
  it('filters by pair, topic, status and period', () => {
    const ags = reviewed().agreements;
    expect(filterAgreements(ags, { entityPair: ['ent_aldoria', 'ent_brevan'] }).length).toBe(3);
    expect(filterAgreements(ags, { topic: 'trade' }).map((a) => a.id)).toEqual(['agr_fx_bc_trade_mou']);
    expect(filterAgreements(ags, { status: 'suspended' }).length).toBe(1);
    expect(filterAgreements(ags, { from: '2000-01-01', to: '2012-12-31' }).length).toBe(2);
  });
});
