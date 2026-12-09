// WatchSignal, Forecast, ForecastRevision, Resolution.
import { s } from './s.js';
import { rw, idList, uncertainty, actorRef } from './common.js';

export const WATCH_STATUSES = ['not yet observed', 'observed', 'contradicted', 'stale', 'uncertain'];

export const WatchSignal = rw(
  {
    title: s.text(1, 200),
    plainExplanation: s.text(1, 800),
    caseLabel: s.text(1, 200),
    claimIds: idList({ min: 1, max: 20 }),
    sourceIds: idList({ min: 1, max: 20 }),
    forecastId: s.nullable(s.id()),
    deadline: s.nullable(s.date()),
    lastChecked: s.date(),
    staleAfterDays: s.number({ min: 1, max: 730, int: true }),
    recordedStatus: s.enum(WATCH_STATUSES),
    whyItMatters: s.text(1, 600),
    cannotEstablish: s.text(1, 600),
    uncertainty: uncertainty(),
    neutralQuestions: s.array(s.text(1, 300), { min: 1, max: 8 }),
    nextCheck: s.text(1, 300),
  },
);

export const Resolution = rw(
  {
    forecastId: s.id(),
    outcome: s.enum(['occurred', 'did_not_occur', 'unresolved', 'annulled']),
    resolvedOn: s.nullable(s.date()),
    resolutionSourceId: s.nullable(s.id()),
    reviewer: s.nullable(actorRef()),
    notes: s.text(1, 800),
  },
  (v, p, i, fail) => {
    if ((v.outcome === 'occurred' || v.outcome === 'did_not_occur') && (!v.resolvedOn || !v.resolutionSourceId || !v.reviewer)) fail('outcome', 'a scored resolution needs a date, a resolution source and a reviewer; otherwise leave it unresolved');
  },
);

const estimate = () => s.object({
  kind: s.enum(['documented_probability', 'uncalibrated_model_output', 'qualitative']),
  probability: s.nullable(s.number({ min: 0, max: 1 })),
  qualitative: s.nullable(s.enum(['low', 'moderate', 'high'])),
  methodNote: s.text(1, 800),
}, (v, p, i, fail) => {
  if (v.kind === 'qualitative' && (v.probability !== null || !v.qualitative)) fail('kind', 'qualitative estimates carry a label and no number');
  if (v.kind !== 'qualitative' && v.probability === null) fail('probability', 'numeric estimate kinds need a probability');
});

export const ForecastRevision = rw(
  {
    forecastId: s.id(),
    revisedOn: s.date(),
    oldEstimate: s.nullable(estimate()),
    newEstimate: estimate(),
    reason: s.text(1, 800),
    evidenceClaimIds: idList({ max: 20 }),
    revisedBy: actorRef(),
  },
);

export const Forecast = rw(
  {
    question: s.text(10, 500),
    outcomeDefinition: s.text(1, 800),
    populationOrGeography: s.text(1, 300),
    startDate: s.date(),
    deadline: s.date(),
    horizonDescription: s.text(1, 100),
    currentEstimate: estimate(),
    analyst: actorRef(),
    modelOrRuleVersion: s.text(1, 100),
    evidenceClaimIds: idList({ min: 1, max: 30 }),
    assumptions: s.array(s.text(1, 400), { min: 1, max: 20 }),
    causalCaveats: s.array(s.text(1, 400), { max: 20 }),
    missingFacts: s.array(s.text(1, 400), { max: 20 }),
    alternativeScenarios: s.array(s.object({ label: s.text(1, 150), description: s.text(1, 500) }), { min: 1, max: 8 }),
    baseRate: s.nullable(s.object({ referenceClass: s.text(1, 300), note: s.text(1, 500) })),
    changeConditions: s.array(s.text(1, 400), { min: 1, max: 12 }),
    indicators: s.array(
      s.object({ id: s.id(), definition: s.text(1, 400), sourceId: s.id(), cadence: s.text(1, 100), deadline: s.nullable(s.date()), raisesConfidenceIf: s.text(1, 300), lowersConfidenceIf: s.text(1, 300), watchSignalId: s.id() }),
      { min: 1, max: 10 },
    ),
    revisionIds: idList({ max: 50 }),
    resolution: s.object({ rule: s.text(1, 600), source: s.text(1, 300), expectedResolutionDate: s.date(), reviewer: s.nullable(actorRef()) }),
    resolutionId: s.nullable(s.id()),
    uncertainty: uncertainty(),
    kindLabel: s.literal('forecast'),
  },
  (v, p, i, fail) => {
    if (v.deadline <= v.startDate) fail('deadline', 'deadline must be after startDate');
    if (/\b(improve|better|worse|good|bad)\b/i.test(v.question) && !/\b(by|before|on|between)\b/i.test(v.question)) fail('question', 'question looks ambiguous and lacks a resolvable criterion');
    if (v.currentEstimate.kind === 'documented_probability' && v.currentEstimate.methodNote.length < 40) fail('currentEstimate', 'a documented probability needs a described method');
  },
);
