// CountryOrEntity, EntityCrosswalk, Agreement, ConflictRecord, CoverageAssessment.
import { s } from './s.js';
import { rw, idList, uncertainty } from './common.js';

export const AGREEMENT_STATUSES = ['signed', 'ratified', 'in_force', 'suspended', 'expired_terminated', 'withdrawn', 'not_yet_in_force', 'uncertain'];
export const PARTY_STATUSES = ['signed', 'ratified', 'acceded', 'withdrawn', 'unknown'];
export const TOPICS = [
  'peace_armistice', 'non_aggression', 'borders', 'arms_control', 'confidence_building',
  'diplomacy', 'trade', 'water_resources', 'humanitarian_law', 'dispute_resolution',
];

export const CountryOrEntity = rw(
  {
    label: s.text(1, 200),
    kind: s.enum(['state', 'historical_state', 'territory', 'organization', 'disputed']),
    iso3: s.nullable(s.string({ pattern: /^[A-Z]{3}$/ })), // fixtures use ISO user-assigned codes (XAA..XZZ)
    validFrom: s.nullable(s.date()),
    validTo: s.nullable(s.date()),
    aliases: s.array(s.text(1, 200), { max: 30 }),
    predecessorIds: idList({ max: 10 }),
    successorIds: idList({ max: 10 }),
    successionNote: s.nullable(s.text(1, 800)),
    recognitionNote: s.nullable(s.text(1, 800)),
  },
  (v, p, i, fail) => {
    if (v.kind === 'historical_state' && !v.validTo) fail('validTo', 'historical entities need an end date (or use kind "disputed")');
    if (v.validTo && v.validFrom && v.validTo < v.validFrom) fail('validTo', 'validTo precedes validFrom');
    if (v.successorIds.length && !v.successionNote) fail('successionNote', 'succession links require a documented rationale; historical entities are never silently equated with current states');
  },
);

export const EntityCrosswalk = rw(
  {
    entityId: s.nullable(s.id()), // null when unresolved
    sourceDataset: s.text(1, 200),
    datasetRelease: s.text(1, 60),
    originalId: s.text(1, 100),
    originalLabel: s.text(1, 200),
    validFrom: s.nullable(s.date()),
    validTo: s.nullable(s.date()),
    mappingStatus: s.enum(['mapped', 'contested', 'unresolved']),
    rationale: s.text(1, 800),
    confidence: s.enum(['high', 'medium', 'low']),
    reviewer: s.nullable(s.text(1, 100)),
  },
  (v, p, i, fail) => {
    if (v.mappingStatus === 'mapped' && !v.entityId) fail('entityId', 'a mapped record needs an entityId');
    if (v.mappingStatus === 'unresolved' && v.entityId) fail('entityId', 'unresolved mappings carry no entityId');
  },
);

const party = () => s.object({
  entityId: s.id(),
  role: s.text(1, 100),
  partyStatus: s.enum(PARTY_STATUSES),
  signedOn: s.nullable(s.date()),
  ratifiedOrAccededOn: s.nullable(s.date()),
  withdrawnOn: s.nullable(s.date()),
  provenanceSourceId: s.id(),
});

export const Agreement = rw(
  {
    title: s.text(1, 300),
    alternativeTitles: s.array(s.text(1, 300), { max: 10 }),
    topic: s.enum(TOPICS),
    form: s.enum(['bilateral', 'multilateral']),
    signingDate: s.nullable(s.date()),
    effectiveDate: s.nullable(s.date()),
    endDate: s.nullable(s.date()),
    status: s.enum(AGREEMENT_STATUSES),
    statusProvenanceSourceId: s.id(),
    statusHistory: s.array(s.object({ status: s.enum(AGREEMENT_STATUSES), date: s.date(), sourceId: s.id() }), { min: 1, max: 30 }),
    scope: s.text(1, 600),
    parties: s.array(party(), { min: 2, max: 200 }),
    depositaryOrResponsibleOrg: s.nullable(s.text(1, 200)),
    textUrls: s.array(s.url(), { max: 5 }),
    retrievedAt: s.datetime(),
    obligations: s.array(
      s.object({ text: s.text(1, 500), extraction: s.enum(['machine_unverified', 'reviewed']), sourceId: s.id(), locator: s.text(1, 100) }),
      { max: 30 },
    ),
    verificationNote: s.text(1, 500),
  },
  (v, p, i, fail) => {
    if (v.form === 'bilateral' && v.parties.length !== 2) fail('parties', 'a bilateral agreement has exactly two parties');
    if (v.status === 'in_force' && !v.effectiveDate) fail('effectiveDate', 'in_force status needs an effective date');
    const last = v.statusHistory[v.statusHistory.length - 1];
    if (last.status !== v.status) fail('status', 'status must equal the last statusHistory entry (do not collapse "signed" into "in force")');
  },
);

export const ConflictRecord = rw(
  {
    datasetId: s.text(1, 100),
    datasetRelease: s.text(1, 60),
    originalConflictId: s.text(1, 100),
    definition: s.text(1, 600),
    threshold: s.text(1, 300),
    inclusionCriteria: s.text(1, 400),
    periodStart: s.date(),
    periodEnd: s.nullable(s.date()),
    sourceActors: s.array(s.object({ originalId: s.text(1, 100), originalLabel: s.text(1, 200), crosswalkId: s.nullable(s.id()) }), { min: 2, max: 20 }),
    eventOrBattleDeathCount: s.nullable(s.number({ min: 0, int: true })),
    countUnit: s.nullable(s.text(1, 100)),
    uncertainty: uncertainty(),
  },
  (v, p, i, fail) => {
    if (v.eventOrBattleDeathCount !== null && !v.countUnit) fail('countUnit', 'counts need a unit tied to the dataset definition');
  },
);

export const COVERAGE_RESULTS = [
  'qualifying_agreement_found', 'no_qualifying_agreement_found_in_covered_sources',
  'coverage_incomplete', 'not_evaluated_no_documented_conflict', 'confirmed_absence',
];

export const CoverageAssessment = rw(
  {
    entityA: s.id(),
    entityB: s.id(),
    topic: s.enum(TOPICS),
    conflictDatasetId: s.text(1, 100),
    conflictWindow: s.object({ start: s.date(), end: s.date() }),
    conflictRecordIds: idList({ max: 30 }),
    result: s.enum(COVERAGE_RESULTS),
    coveredProviderIds: idList({ max: 30 }),
    snapshotDate: s.date(),
    lastChecked: s.date(),
    qualifyingAgreementIds: idList({ max: 30 }),
    nearMissNotes: s.array(s.text(1, 500), { max: 20 }),
    searchLimitations: s.array(s.text(1, 400), { min: 1, max: 20 }),
    statusConfidence: s.enum(['low', 'medium', 'high']),
    authoritativeAbsenceSourceId: s.nullable(s.id()),
    explanation: s.text(1, 1200),
  },
  (v, p, i, fail) => {
    if (v.result === 'confirmed_absence' && !v.authoritativeAbsenceSourceId) fail('result', '"confirmed_absence" requires an authoritative source that explicitly establishes absence');
    if (v.result !== 'confirmed_absence' && v.authoritativeAbsenceSourceId) fail('authoritativeAbsenceSourceId', 'only confirmed_absence may cite an absence source');
    if (v.result === 'qualifying_agreement_found' && v.qualifyingAgreementIds.length === 0) fail('qualifyingAgreementIds', 'required');
  },
);
