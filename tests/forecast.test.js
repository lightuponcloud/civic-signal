import { describe, it, expect } from './harness.js';
import { validateRevisionChain, reviseForecast, brier, scoreForecast, calibrationSummary, forecastState, revisionsFor, describeEstimate, estimateAtDeadline } from '../site/js/lib/forecast.js';
import { COLLECTIONS } from '../site/js/schemas/index.js';
import { validate } from '../site/js/schemas/s.js';
import { reviewed, clone, find } from './util.js';

const d = reviewed();
const fc = (id) => clone(find(d.forecasts, id));
const res = (id) => d.resolutions.find((r) => r.forecastId === id) ?? null;

describe('forecast structure', () => {
  it('requires a resolvable question, deadline after start, and explicit resolution rule', () => {
    const f = fc('fc_fx_milestone');
    expect(validate(COLLECTIONS.forecasts, f).ok).toBe(true);
    const vague = clone(f); vague.question = 'Will the situation improve?';
    expect(validate(COLLECTIONS.forecasts, vague).ok).toBe(false);
    const late = clone(f); late.deadline = late.startDate;
    expect(validate(COLLECTIONS.forecasts, late).ok).toBe(false);
    const norule = clone(f); delete norule.resolution;
    expect(validate(COLLECTIONS.forecasts, norule).ok).toBe(false);
  });
  it('allows a probability only with a stated kind and method; qualitative estimates carry no number', () => {
    const f = fc('fc_fx_permit_data');
    f.currentEstimate.methodNote = 'short';
    expect(validate(COLLECTIONS.forecasts, f).ok).toBe(false);
    const q = fc('fc_fx_milestone'); q.currentEstimate.probability = 0.5;
    expect(validate(COLLECTIONS.forecasts, q).ok).toBe(false);
    expect(describeEstimate(find(d.forecasts, 'fc_fx_release_notice').currentEstimate)).toContain('uncalibrated');
    expect(describeEstimate(find(d.forecasts, 'fc_fx_permit_data').currentEstimate)).toContain('documented method');
  });
  it('every forecast links assumptions, scenarios, evidence, resolution criteria and watch indicators', () => {
    for (const f of d.forecasts) {
      expect(f.assumptions.length).toBeGreaterThan(0);
      expect(f.alternativeScenarios.length).toBeGreaterThan(0);
      expect(f.evidenceClaimIds.length).toBeGreaterThan(0);
      expect(f.resolution.rule.length).toBeGreaterThan(10);
      expect(f.indicators.length).toBeGreaterThan(0);
      for (const i of f.indicators) expect(d.watchSignals.some((s) => s.id === i.watchSignalId)).toBe(true);
    }
  });
});

describe('forecast revisions', () => {
  it('fixtures have an unbroken revision chain ending at the current estimate', () => {
    for (const f of d.forecasts) expect(validateRevisionChain(f, d.forecastRevisions)).toEqual([]);
  });
  it('detects an overwritten (edited) history', () => {
    const f = fc('fc_fx_permit_data');
    const revs = clone(d.forecastRevisions);
    revs.find((r) => r.id === 'frv_fx_permit_2').oldEstimate.probability = 0.99;
    expect(validateRevisionChain(f, revs).some((p) => /overwritten|skipped/.test(p))).toBe(true);
    const f2 = fc('fc_fx_permit_data'); f2.currentEstimate.probability = 0.1;
    expect(validateRevisionChain(f2, d.forecastRevisions).some((p) => /differs/.test(p))).toBe(true);
  });
  it('revising appends a new revision and keeps every earlier one', () => {
    const f = fc('fc_fx_permit_data');
    const before = revisionsFor(f.id, d.forecastRevisions).length;
    const newEst = { kind: 'documented_probability', probability: 0.5, qualitative: null, methodNote: 'Reference class reassessed after the release calendar changed; see the linked claim for the details.' };
    const { forecast, revision } = reviseForecast(f, newEst, { revisionId: 'frv_fx_permit_3', revisedOn: '2026-12-20', reason: 'Calendar update', evidenceClaimIds: ['cl_fx_stat_calendar'], revisedBy: { id: 'a', type: 'human' }, now: '2026-12-20T10:00:00Z' });
    expect(revision.oldEstimate).toEqual(f.currentEstimate);
    expect(forecast.revisionIds).toEqual([...f.revisionIds, 'frv_fx_permit_3']);
    const all = [...d.forecastRevisions, revision];
    expect(revisionsFor(f.id, all)).toHaveLength(before + 1);
    expect(validateRevisionChain(forecast, all)).toEqual([]);
    expect(f.revisionIds).toHaveLength(2); // input untouched
  });
});

describe('forecast resolution and scoring', () => {
  it('computes Brier scores for resolved binary forecasts using the estimate in force at the deadline', () => {
    expect(brier(0.8, true)).toBeCloseTo(0.04);
    expect(brier(0.4, false)).toBeCloseTo(0.16);
    const s1 = scoreForecast(find(d.forecasts, 'fc_fx_release_notice'), d.forecastRevisions, res('fc_fx_release_notice'));
    expect(s1.scored).toBe(true);
    expect(s1.brier).toBeCloseTo(0.04);
    const s2 = scoreForecast(find(d.forecasts, 'fc_fx_baseline'), d.forecastRevisions, res('fc_fx_baseline'));
    expect(s2.brier).toBeCloseTo(0.16);
    expect(estimateAtDeadline(find(d.forecasts, 'fc_fx_baseline'), d.forecastRevisions).probability).toBe(0.4);
  });
  it('never scores unresolved, annulled or qualitative forecasts', () => {
    expect(scoreForecast(find(d.forecasts, 'fc_fx_timetable'), d.forecastRevisions, null).scored).toBe(false);
    expect(scoreForecast(find(d.forecasts, 'fc_fx_release_notice'), d.forecastRevisions, { outcome: 'unresolved' }).scored).toBe(false);
    expect(scoreForecast(find(d.forecasts, 'fc_fx_release_notice'), d.forecastRevisions, { outcome: 'annulled' }).scored).toBe(false);
    expect(scoreForecast(find(d.forecasts, 'fc_fx_milestone'), d.forecastRevisions, { outcome: 'occurred' }).scored).toBe(false);
  });
  it('shows a past-deadline forecast without resolution as unresolved, not right or wrong', () => {
    const now = new Date('2026-12-08T09:00:00Z');
    expect(forecastState(find(d.forecasts, 'fc_fx_timetable'), null, now)).toBe('past_deadline_unresolved');
    expect(forecastState(find(d.forecasts, 'fc_fx_milestone'), null, now)).toBe('open');
    expect(forecastState(find(d.forecasts, 'fc_fx_baseline'), res('fc_fx_baseline'), now)).toBe('resolved');
  });
  it('a scored resolution needs a date, source and reviewer', () => {
    const r = clone(d.resolutions[0]); r.reviewer = null;
    expect(validate(COLLECTIONS.resolutions, r).ok).toBe(false);
    const u = clone(d.resolutions[0]); u.outcome = 'unresolved'; u.reviewer = null; u.resolvedOn = null; u.resolutionSourceId = null;
    expect(validate(COLLECTIONS.resolutions, u).ok).toBe(true);
  });
  it('does not imply calibration from a tiny sample', () => {
    const scores = d.forecasts.map((f) => scoreForecast(f, d.forecastRevisions, res(f.id)));
    const c = calibrationSummary(scores);
    expect(c.n).toBe(2);
    expect(c.calibrationClaimAllowed).toBe(false);
    expect(c.caution).toContain('too small');
    expect(calibrationSummary(Array.from({ length: 30 }, () => ({ scored: true, brier: 0.1 }))).calibrationClaimAllowed).toBe(true);
  });
});
