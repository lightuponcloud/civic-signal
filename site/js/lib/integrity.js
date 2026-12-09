// Cross-collection integrity checks shared by the validator tool, the publish gate and the tests.
// Input: data = { collectionName: record[] }. Output: array of { level, collection, id, message }.
import { COLLECTIONS } from '../schemas/index.js';
import { validate } from '../schemas/s.js';
import { indexById, claimsAreCited } from './evidence.js';
import { lintRecord, LINT_FIELDS, lintAnalogyWording } from './language.js';
import { evaluatePattern } from './patterns.js';
import { checkCommitmentAssessment } from './commitments.js';
import { validateRevisionChain } from './forecast.js';
import { validateEdge } from './knowledge.js';
import { validateStatusHistory } from './agreements.js';

const arr = (x) => (Array.isArray(x) ? x : x == null ? [] : [x]);
const E = 'error';

// [collection, label, extractor, target collection(s)]
export const REFS = [
  ['sources', 'providerId', (r) => r.providerId, ['providers']],
  ['claims', 'sourceRefs.sourceId', (r) => r.sourceRefs.map((x) => x.sourceId), ['sources']],
  ['claims', 'subjectIds', (r) => r.subjectIds, ['entities', 'officials', 'actions', 'commitments', 'agreements', 'strategicCases', 'forecasts']],
  ['officials', 'jurisdictionId', (r) => r.jurisdictionId, ['entities']],
  ['actions', 'officialId', (r) => r.officialId, ['officials']],
  ['actions', 'claimIds', (r) => r.claimIds, ['claims']],
  ['commitments', 'speakerOfficialId', (r) => r.speakerOfficialId, ['officials']],
  ['commitments', 'sourceId', (r) => r.sourceId, ['sources']],
  ['commitments', 'relatedActionIds', (r) => r.relatedActionIds, ['actions']],
  ['commitments', 'claimIds', (r) => r.claimIds, ['claims']],
  ['commitmentAssessments', 'commitmentId', (r) => r.commitmentId, ['commitments']],
  ['commitmentAssessments', 'searchedProviderIds', (r) => r.searchedProviderIds, ['providers']],
  ['commitmentAssessments', 'evidenceActionIds', (r) => r.evidenceActionIds, ['actions']],
  ['commitmentAssessments', 'evidenceClaimIds', (r) => r.evidenceClaimIds, ['claims']],
  ['entities', 'predecessor/successor', (r) => [...r.predecessorIds, ...r.successorIds], ['entities']],
  ['crosswalks', 'entityId', (r) => r.entityId, ['entities']],
  ['agreements', 'party entity', (r) => r.parties.map((p) => p.entityId), ['entities']],
  ['agreements', 'sources', (r) => [r.statusProvenanceSourceId, ...r.parties.map((p) => p.provenanceSourceId), ...r.statusHistory.map((h) => h.sourceId), ...r.obligations.map((o) => o.sourceId)], ['sources']],
  ['conflicts', 'crosswalkId', (r) => r.sourceActors.map((a) => a.crosswalkId), ['crosswalks']],
  ['coverageAssessments', 'entities', (r) => [r.entityA, r.entityB], ['entities']],
  ['coverageAssessments', 'refs', (r) => [...r.conflictRecordIds], ['conflicts']],
  ['coverageAssessments', 'agreements', (r) => r.qualifyingAgreementIds, ['agreements']],
  ['coverageAssessments', 'providers', (r) => r.coveredProviderIds, ['providers']],
  ['strategicCases', 'claimIds', (r) => [...r.claimIds, ...r.actors.flatMap((a) => a.claimIds)], ['claims']],
  ['strategicCases', 'actor refs', (r) => r.actors.map((a) => a.ref), ['entities', 'officials']],
  ['patternAssessments', 'caseId', (r) => r.caseId, ['strategicCases']],
  ['patternAssessments', 'claims', (r) => [...r.evidenceClaimIds, ...r.conditions.flatMap((c) => c.claimIds), ...r.incentives.flatMap((c) => c.claimIds), ...r.choices.flatMap((c) => c.options.flatMap((o) => o.claimIds)), ...r.ordinalPreferences.flatMap((p) => p.claimIds), ...Object.values(r.repetition).flatMap((t) => t.claimIds)], ['claims']],
  ['patternAssessments', 'actor refs', (r) => [...r.actors.map((a) => a.ref), ...r.choices.map((c) => c.actorRef), ...r.incentives.map((c) => c.actorRef)], ['entities', 'officials']],
  ['patternEvidence', 'assessmentId', (r) => r.assessmentId, ['patternAssessments']],
  ['patternEvidence', 'claimId', (r) => r.claimId, ['claims']],
  ['watchSignals', 'claims', (r) => r.claimIds, ['claims']],
  ['watchSignals', 'sources', (r) => r.sourceIds, ['sources']],
  ['watchSignals', 'forecastId', (r) => r.forecastId, ['forecasts']],
  ['forecasts', 'claims', (r) => r.evidenceClaimIds, ['claims']],
  ['forecasts', 'revisions', (r) => r.revisionIds, ['forecastRevisions']],
  ['forecasts', 'resolutionId', (r) => r.resolutionId, ['resolutions']],
  ['forecasts', 'indicator sources', (r) => r.indicators.map((i) => i.sourceId), ['sources']],
  ['forecasts', 'indicator signals', (r) => r.indicators.map((i) => i.watchSignalId), ['watchSignals']],
  ['forecastRevisions', 'forecastId', (r) => r.forecastId, ['forecasts']],
  ['resolutions', 'forecastId', (r) => r.forecastId, ['forecasts']],
  ['resolutions', 'resolutionSourceId', (r) => r.resolutionSourceId, ['sources']],
  ['knowledgeNodes', 'claimIds', (r) => r.claimIds, ['claims']],
  ['knowledgeEdges', 'nodes', (r) => [r.fromId, r.toId], ['knowledgeNodes']],
  ['knowledgeEdges', 'claimIds', (r) => r.claimIds, ['claims']],
  ['reviewDecisions', 'target', (r) => r.targetId, Object.keys(COLLECTIONS)],
  ['corrections', 'target', (r) => r.targetId, Object.keys(COLLECTIONS)],
];

export function checkIntegrity(data, { now = new Date() } = {}) {
  const out = [];
  const add = (collection, id, message, level = E) => out.push({ level, collection, id, message });
  const all = new Map(); // id -> {collection, record}

  // 1) schema + unique ids
  for (const [name, schema] of Object.entries(COLLECTIONS)) {
    for (const rec of data[name] ?? []) {
      const r = validate(schema, rec);
      if (!r.ok) for (const iss of r.issues) add(name, rec?.id ?? '(no id)', `schema: ${iss.path}: ${iss.message}`);
      if (rec?.id) {
        if (all.has(rec.id)) add(name, rec.id, `duplicate id also used in ${all.get(rec.id).collection}`);
        else all.set(rec.id, { collection: name, record: rec });
      }
    }
  }
  const col = (n) => data[n] ?? [];
  const idsIn = (names) => (id) => names.some((n) => all.get(id)?.collection === n);

  // 2) referential integrity (+ no fixture/live mixing)
  for (const [name, label, get, targets] of REFS) {
    for (const rec of col(name)) {
      let ids;
      try { ids = arr(get(rec)).filter(Boolean); } catch { continue; } // schema failure already reported
      for (const id of ids) {
        if (!idsIn(targets)(id)) { add(name, rec.id, `${label}: "${id}" not found in ${targets.join('/')}`); continue; }
        const tgt = all.get(id).record;
        if (rec.dataClass === 'live' && tgt.dataClass === 'fixture') add(name, rec.id, `${label}: live record references fixture record ${id}`);
      }
    }
  }

  // 3) namespace separation: no real-world record may embed simulation ids/data
  for (const [name, recs] of Object.entries(data)) {
    for (const rec of recs) {
      const text = JSON.stringify(rec);
      if (/"namespace":"simulation"/.test(text)) add(name, rec.id, 'simulation-namespace data found inside a real-world record');
      if (name !== 'knowledgeNodes' && /"(run|scn|gamerun)_[a-z0-9_.-]+"/.test(text)) add(name, rec.id, 'references a simulation (GameRun/GameScenario) id; simulation outputs are not evidence');
    }
  }

  // 4) citations
  const sources = indexById(col('sources'));
  const claims = indexById(col('claims'));
  for (const claim of col('claims')) for (const p of claimsAreCited([claim.id], claims, sources)) add('claims', claim.id, `citation: ${p}`);
  for (const sig of col('watchSignals')) for (const sid of sig.sourceIds) if (sources.get(sid)?.kind === 'discovery_headline') add('watchSignals', sig.id, `signal cites headline-only source ${sid} as its basis`, 'warning');

  // 5) language lint
  for (const [name, fields] of Object.entries(LINT_FIELDS)) {
    for (const rec of col(name)) {
      for (const f of lintRecord(rec, fields)) add(name, rec.id, `language: ${f.path} - ${f.rule} ("${f.match}"): ${f.why}`);
    }
  }
  for (const a of col('patternAssessments')) for (const f of lintAnalogyWording(a)) add('patternAssessments', a.id, `language: ${f.rule} - ${f.why}`);

  // 6) domain rules
  for (const a of col('patternAssessments')) {
    if (!a.conditions) continue;
    try { for (const p of evaluatePattern(a).problems) add('patternAssessments', a.id, `pattern: ${p}`); } catch (e) { add('patternAssessments', a.id, `pattern: ${e.message}`); }
  }
  const commitments = indexById(col('commitments'));
  for (const a of col('commitmentAssessments')) {
    const c = commitments.get(a.commitmentId);
    if (c) for (const p of checkCommitmentAssessment(a, c).problems) add('commitmentAssessments', a.id, `commitment: ${p}`);
  }
  for (const ag of col('agreements')) for (const p of validateStatusHistory(ag.statusHistory ?? [])) add('agreements', ag.id, `status: ${p}`);
  for (const f of col('forecasts')) for (const p of validateRevisionChain(f, col('forecastRevisions'))) add('forecasts', f.id, `revisions: ${p}`);
  const nodes = indexById(col('knowledgeNodes'));
  for (const e of col('knowledgeEdges')) for (const p of validateEdge(e, nodes)) add('knowledgeEdges', e.id, `knowledge: ${p}`);
  for (const s of col('sources')) if (Date.parse(s.retrievedAt) > now.getTime() + 86400000) add('sources', s.id, 'retrievedAt is in the future');

  return out;
}

export const errorsOnly = (list) => list.filter((x) => x.level === E);

