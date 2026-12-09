// Agreement status transitions, qualifying-agreement logic, and gap semantics.
// A "gap" here only ever means: no qualifying, verified, in-force agreement was found in the COVERED sources.

export const TRANSITIONS = {
  signed: ['ratified', 'not_yet_in_force', 'in_force', 'withdrawn', 'expired_terminated', 'uncertain'],
  ratified: ['not_yet_in_force', 'in_force', 'withdrawn', 'expired_terminated', 'uncertain'],
  not_yet_in_force: ['ratified', 'in_force', 'withdrawn', 'expired_terminated', 'uncertain'],
  in_force: ['suspended', 'expired_terminated', 'withdrawn', 'uncertain'],
  suspended: ['in_force', 'expired_terminated', 'withdrawn', 'uncertain'],
  expired_terminated: ['uncertain'],
  withdrawn: ['uncertain'],
  uncertain: ['signed', 'ratified', 'not_yet_in_force', 'in_force', 'suspended', 'expired_terminated', 'withdrawn'],
};

export const canTransition = (from, to) => (TRANSITIONS[from] ?? []).includes(to);

// Returns problems for a chronological statusHistory. Never infers a status that is not recorded.
export function validateStatusHistory(history) {
  const problems = [];
  for (let k = 1; k < history.length; k++) {
    const a = history[k - 1];
    const b = history[k];
    if (b.date < a.date) problems.push(`history entry ${k} is dated before entry ${k - 1}`);
    if (!canTransition(a.status, b.status)) problems.push(`transition ${a.status} -> ${b.status} is not allowed`);
  }
  return problems;
}

const BOUND = new Set(['ratified', 'acceded']);

export function partyIsBound(party) {
  return BOUND.has(party.partyStatus) && !party.withdrawnOn;
}

const normTopic = (t) => t;

export function agreementQualifies(agreement, entityA, entityB, topic, asOf) {
  const reasons = [];
  if (agreement.status !== 'in_force') reasons.push(`status is ${agreement.status}, not in_force`);
  if (normTopic(agreement.topic) !== topic) reasons.push(`topic is ${agreement.topic}, not ${topic}`);
  const pa = agreement.parties.find((p) => p.entityId === entityA);
  const pb = agreement.parties.find((p) => p.entityId === entityB);
  if (!pa || !pb) reasons.push('not both entities are listed parties');
  else {
    for (const [p, id] of [[pa, entityA], [pb, entityB]]) {
      if (!partyIsBound(p)) reasons.push(`${id} party status is "${p.partyStatus}", which is not a recorded ratification/accession`);
    }
  }
  if (!agreement.statusProvenanceSourceId) reasons.push('no provenance for status');
  if (agreement.effectiveDate && agreement.effectiveDate > asOf) reasons.push('effective date is after the as-of date');
  if (agreement.endDate && agreement.endDate <= asOf) reasons.push('agreement ended on or before the as-of date');
  if (!['approved', 'synthetic_fixture'].includes(agreement.reviewStatus)) reasons.push('agreement record is not reviewed');
  return { qualifies: reasons.length === 0, reasons };
}

// Which crosswalk-mapped entities does a conflict record involve? Only 'mapped' crosswalks count.
export function conflictEntityIds(conflict, crosswalksById) {
  const ids = new Set();
  const contested = [];
  for (const a of conflict.sourceActors) {
    const cw = a.crosswalkId ? crosswalksById.get(a.crosswalkId) : null;
    if (cw && cw.mappingStatus === 'mapped' && cw.entityId) ids.add(cw.entityId);
    else if (cw) contested.push({ original: a.originalLabel, status: cw.mappingStatus, entityId: cw.entityId });
  }
  return { ids, contested };
}

const overlaps = (cStart, cEnd, wStart, wEnd) => cStart <= wEnd && (cEnd ?? '9999-12-31') >= wStart;

export function conflictsForPair(entityA, entityB, conflicts, crosswalksById, datasetId, window) {
  const hits = [];
  const notes = [];
  for (const c of conflicts) {
    if (c.datasetId !== datasetId) continue;
    if (!overlaps(c.periodStart, c.periodEnd, window.start, window.end)) continue;
    const { ids, contested } = conflictEntityIds(c, crosswalksById);
    if (ids.has(entityA) && ids.has(entityB)) hits.push(c);
    else if ((ids.has(entityA) || ids.has(entityB)) && contested.length) {
      notes.push(`Conflict ${c.id} involves an actor ("${contested.map((x) => x.original).join('", "')}") whose mapping to a present-day entity is ${contested.map((x) => x.status).join('/')}; it is not counted as a documented conflict for this pair.`);
    }
  }
  return { hits, notes };
}

// coverage: { providerIds: string[], coveredTopics: string[], snapshotDate: 'YYYY-MM-DD', limitations: string[] }
export function detectGap({ entityA, entityB, topic, agreements, conflicts, crosswalks, entities, config, coverage, asOf }) {
  const cwById = new Map(crosswalks.map((c) => [c.id, c]));
  const limitations = [...coverage.limitations];
  const base = {
    entityA, entityB, topic, conflictDatasetId: config.datasetId, conflictWindow: config.window,
    coveredProviderIds: [...coverage.providerIds], snapshotDate: coverage.snapshotDate, lastChecked: asOf,
    qualifyingAgreementIds: [], authoritativeAbsenceSourceId: null,
  };
  const { hits, notes } = conflictsForPair(entityA, entityB, conflicts, cwById, config.datasetId, config.window);
  const nearMiss = [...notes];
  if (hits.length === 0) {
    return { ...base, result: 'not_evaluated_no_documented_conflict', conflictRecordIds: [], nearMissNotes: nearMiss, searchLimitations: limitations, statusConfidence: 'low', explanation: `No documented conflict between these entities was found in dataset ${config.datasetId} for ${config.window.start} to ${config.window.end}, so no agreement-gap check was run. This is not a statement that the pair has no history of conflict outside that dataset and window.` };
  }
  if (coverage.providerIds.length === 0 || !(coverage.coveredTopics.includes(topic) || coverage.coveredTopics.includes('*'))) {
    return { ...base, result: 'coverage_incomplete', conflictRecordIds: hits.map((h) => h.id), nearMissNotes: nearMiss, searchLimitations: limitations, statusConfidence: 'low', explanation: 'Coverage incomplete: no enabled source covers this topic, so no agreement search was possible. This is not evidence that an agreement exists or does not exist.' };
  }
  const qualifying = [];
  for (const ag of agreements) {
    if (ag.topic !== topic) {
      continue;
    }
    const q = agreementQualifies(ag, entityA, entityB, topic, asOf);
    if (q.qualifies) qualifying.push(ag);
    else if (ag.parties.some((p) => p.entityId === entityA) && ag.parties.some((p) => p.entityId === entityB)) {
      nearMiss.push(`${ag.id} lists both entities but does not qualify: ${q.reasons.join('; ')}.`);
    }
  }
  // Possible-predecessor notes: never treated as qualifying.
  const byId = new Map(entities.map((e) => [e.id, e]));
  for (const id of [entityA, entityB]) {
    for (const pred of byId.get(id)?.predecessorIds ?? []) {
      for (const ag of agreements) {
        if (ag.topic === topic && ag.parties.some((p) => p.entityId === pred)) {
          nearMiss.push(`${ag.id} involves ${pred}, a possible predecessor of ${id}. Succession is not assumed, so it is not counted as qualifying; a reviewer should assess succession separately.`);
        }
      }
    }
  }
  if (qualifying.length) {
    return { ...base, result: 'qualifying_agreement_found', conflictRecordIds: hits.map((h) => h.id), qualifyingAgreementIds: qualifying.map((a) => a.id), nearMissNotes: nearMiss, searchLimitations: limitations, statusConfidence: 'medium', explanation: `A qualifying in-force agreement on "${topic}" was found in covered sources: ${qualifying.map((a) => a.id).join(', ')}.` };
  }
  return { ...base, result: 'no_qualifying_agreement_found_in_covered_sources', conflictRecordIds: hits.map((h) => h.id), nearMissNotes: nearMiss, searchLimitations: limitations, statusConfidence: 'low', explanation: 'No qualifying agreement found in covered sources. This means none matching these filters (both entities bound, topic, status in force) was identified in the covered sources as of the snapshot date. It does not prove that no agreement exists outside this coverage.' };
}

export const GAP_WORDING = {
  qualifying_agreement_found: 'Qualifying agreement found in covered sources',
  no_qualifying_agreement_found_in_covered_sources: 'No qualifying agreement found in covered sources',
  coverage_incomplete: 'Coverage incomplete',
  not_evaluated_no_documented_conflict: 'Not evaluated (no documented conflict in the selected dataset and window)',
  confirmed_absence: 'Absence confirmed by an authoritative source',
};

export function filterAgreements(agreements, { entityId, entityPair, topic, status, from, to } = {}) {
  return agreements.filter((a) => {
    if (entityId && !a.parties.some((p) => p.entityId === entityId)) return false;
    if (entityPair && !(entityPair.every((id) => a.parties.some((p) => p.entityId === id)))) return false;
    if (topic && a.topic !== topic) return false;
    if (status && a.status !== status) return false;
    const d = a.signingDate ?? a.effectiveDate;
    if (from && d && d < from) return false;
    if (to && d && d > to) return false;
    return true;
  });
}
