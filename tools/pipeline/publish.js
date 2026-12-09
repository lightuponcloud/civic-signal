// Assemble a published snapshot from the reviewed store. Isomorphic: no filesystem or Node APIs.
// Returns { files: { 'collection.json': text, ... }, report }.
import { COLLECTION_NAMES, SENSITIVE_COLLECTIONS, COLLECTIONS } from '../../site/js/schemas/index.js';
import { validate } from '../../site/js/schemas/s.js';
import { checkIntegrity, errorsOnly } from '../../site/js/lib/integrity.js';
import { detectGap } from '../../site/js/lib/agreements.js';
import { applyPublicationGate } from './gate.js';
import { applyAllCorrections } from './corrections.js';
import { buildCoverageManifest } from './coverage.js';
import { providerPublishGate } from './providers.js';
import { buildReviewQueue } from './llm.js';
import { canonicalize, sha256Hex, contentHash } from './hash.js';
import { findSecrets } from './ingestion.js';

const AUTOMATION = { id: 'gap-detector', type: 'automation' };
const GAP_VERSION = 'gap-detector/1.0.0';

function generateCoverageAssessments(data, config, now) {
  const out = [];
  const providers = (data.providers ?? []).filter((p) => ['treaty', 'fixture'].includes(p.category) && providerPublishGate(p, now).allowed);
  const snapshotDate = config.snapshotDate ?? now.toISOString().slice(0, 10);
  const fixtureOnly = providers.every((p) => p.dataClass === 'fixture');
  const entityIds = new Set((data.entities ?? []).map((e) => e.id));
  for (const chk of config.gapChecks ?? []) {
    if (!entityIds.has(chk.entityA) || !entityIds.has(chk.entityB)) continue;
    const res = detectGap({
      entityA: chk.entityA, entityB: chk.entityB, topic: chk.topic,
      agreements: data.agreements ?? [], conflicts: data.conflicts ?? [], crosswalks: data.crosswalks ?? [], entities: data.entities ?? [],
      config: { datasetId: (chk.conflictDataset ?? config.conflictDataset).datasetId, window: (chk.conflictDataset ?? config.conflictDataset).window },
      coverage: {
        providerIds: providers.map((p) => p.id), coveredTopics: config.coveredTopics ?? [], snapshotDate,
        limitations: ['Only the enabled sources listed in the coverage manifest were searched.', 'Bilateral treaties, non-registered agreements and national records may be missing from covered sources.', fixtureOnly ? 'All covered sources are synthetic fixtures; nothing here describes real countries.' : 'Source coverage is partial by design.'],
      },
      asOf: snapshotDate,
    });
    out.push({
      id: `cov_${chk.entityA.replace(/^ent_/, '')}_${chk.entityB.replace(/^ent_/, '')}_${chk.topic}`,
      schemaVersion: '1.0.0', namespace: 'real_world', dataClass: fixtureOnly ? 'fixture' : 'live',
      createdAt: now.toISOString(), updatedAt: now.toISOString(), reviewStatus: fixtureOnly ? 'synthetic_fixture' : 'pending_review',
      author: AUTOMATION, provenanceSourceIds: [], ...res,
    });
  }
  return out;
}

export async function buildSnapshot({ data, config, now, previousIndex = [] }) {
  const input = Object.fromEntries(COLLECTION_NAMES.map((n) => [n, [...(data[n] ?? [])]]));
  input.coverageAssessments = [...input.coverageAssessments, ...generateCoverageAssessments(input, config, now)];

  const integrity = checkIntegrity(input, { now });
  const blocked = new Set(errorsOnly(integrity).map((x) => x.id));
  const { published: gated, withheld } = await applyPublicationGate(input, { now, extraBlockedIds: blocked });
  for (const w of withheld) w.reasons = w.reasons.map((r) => r);
  for (const e of errorsOnly(integrity)) {
    const w = withheld.find((x) => x.id === e.id);
    if (w) w.reasons.push(`integrity: ${e.message}`);
  }

  const publishedCorrections = (gated.corrections ?? []);
  const { published, history } = await applyAllCorrections(gated, publishedCorrections);
  // Decisions are published for transparency (schema-validated, no secrets).
  published.reviewDecisions = (input.reviewDecisions ?? []).filter((d) => validate(COLLECTIONS.reviewDecisions, d).ok);

  const snapshotDate = config.snapshotDate ?? now.toISOString().slice(0, 10);
  const files = {};
  const colSummary = {};
  const sorted = {};
  for (const name of COLLECTION_NAMES) sorted[name] = [...(published[name] ?? [])].sort((a, b) => a.id.localeCompare(b.id));
  const contentHashAll = await sha256Hex(canonicalize(sorted));
  const snapshotId = `snap_${contentHashAll.slice(0, 12)}`;
  for (const name of COLLECTION_NAMES) {
    const recs = sorted[name];
    const classes = [...new Set(recs.map((r) => r.dataClass))];
    const body = { collection: name, schemaVersion: '1.0.0', snapshotId, generatedAt: now.toISOString(), dataClass: classes.length === 0 ? 'none' : classes.length === 1 ? classes[0] : 'mixed', records: recs };
    files[`${name}.json`] = JSON.stringify(body, null, 2) + '\n';
    colSummary[name] = { count: recs.length, hash: await contentHash(recs) };
  }

  const providers = sorted.providers;
  const coverage = buildCoverageManifest({ providers, snapshots: data.ingestionSnapshots ?? [], now, snapshotDate });
  const reviewQueue = buildReviewQueue({ ...input, providers: [] }, SENSITIVE_COLLECTIONS); // registry entries are configuration, not reviewable content
  const anyLive = Object.entries(sorted).some(([name, recs]) => name !== 'providers' && recs.some((r) => r.dataClass === 'live'));
  const manifest = {
    snapshotId, generatedAt: now.toISOString(), snapshotDate, schemaVersion: '1.0.0',
    staleAfterDays: config.staleAfterDays ?? 14,
    dataMode: anyLive ? 'contains_live_records' : 'synthetic_fixtures_only',
    scopeStatement: anyLive
      ? 'This snapshot contains reviewed records from the sources listed in the coverage manifest. It is a versioned snapshot, not live monitoring, and does not claim global coverage.'
      : 'This snapshot contains ONLY clearly labeled synthetic fixtures for demonstration. No record here describes a real person, government, agreement, conflict or event, and nothing here is a live finding. It is a versioned static snapshot, not live monitoring.',
    collections: colSummary, coverage,
    withheld: withheld.map((w) => ({ collection: w.collection, id: w.id, sensitive: w.sensitive, reasons: w.reasons })),
    reviewQueue, integrityWarnings: integrity.filter((x) => x.level !== 'error').map((x) => `${x.collection}/${x.id}: ${x.message}`),
    contentHash: contentHashAll,
  };
  files['manifest.json'] = JSON.stringify(manifest, null, 2) + '\n';
  files['history.json'] = JSON.stringify({ generatedAt: now.toISOString(), note: 'Prior versions of corrected records are retained here; corrections never erase published history.', records: history }, null, 2) + '\n';
  const index = [...previousIndex.filter((x) => x.snapshotId !== snapshotId), { snapshotId, generatedAt: now.toISOString(), contentHash: contentHashAll }];
  files['snapshots-index.json'] = JSON.stringify({ snapshots: index }, null, 2) + '\n';

  const secretHits = Object.entries(files).flatMap(([f, t]) => findSecrets(t).map((p) => `${f}: ${p}`));
  const report = {
    snapshotId, published: Object.fromEntries(COLLECTION_NAMES.map((n) => [n, sorted[n].length])), withheld: manifest.withheld,
    integrityErrors: errorsOnly(integrity), secretHits,
  };
  if (secretHits.length) throw new Error('Refusing to emit snapshot: possible secret detected: ' + secretHits.join(', '));
  return { files, report, manifest };
}
