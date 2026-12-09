import { describe, it, expect } from './harness.js';
import { canonicalize, contentHash } from '../tools/pipeline/hash.js';
import { canPerform } from '../tools/pipeline/access.js';
import { providerPublishGate, providerCollectGate, ProviderAdapter, ProviderDisabledError, manualImport, toDiscoveryLeads, HARD_BLOCKED_PROVIDERS } from '../tools/pipeline/providers.js';
import { createIngestionSnapshot, withRetry, RateLimiter, findSecrets } from '../tools/pipeline/ingestion.js';
import { WORKFLOW_STAGES, NullModelProvider, validateModelOutput, asProposal, buildReviewQueue } from '../tools/pipeline/llm.js';
import { applyPublicationGate, approvalFor } from '../tools/pipeline/gate.js';
import { applyCorrection, applyAllCorrections } from '../tools/pipeline/corrections.js';
import { buildCoverageManifest } from '../tools/pipeline/coverage.js';
import { buildSnapshot } from '../tools/pipeline/publish.js';
import { SENSITIVE_COLLECTIONS, COLLECTION_NAMES } from '../site/js/schemas/index.js';
import { reviewed, clone, find, NOW, fetchJson } from './util.js';

const d = reviewed();
const prov = (id) => clone(find(d.providers, id));
const human = (id, roles = ['reviewer']) => ({ id, type: 'human', roles });

// A live (non-fixture) record builder using an entity as a harmless carrier.
const liveEntity = (over = {}) => ({ ...clone(find(d.entities, 'ent_aldoria')), id: 'ent_live_test', dataClass: 'live', reviewStatus: 'approved', author: { id: 'alice', type: 'human' }, createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z', ...over });
const decisionFor = async (rec, over = {}) => ({
  id: 'rd_test', schemaVersion: '1.0.0', namespace: 'real_world', dataClass: 'live', createdAt: '2026-12-02T00:00:00Z', updatedAt: '2026-12-02T00:00:00Z', reviewStatus: 'approved',
  author: { id: 'bob', type: 'human' }, provenanceSourceIds: [], targetCollection: 'entities', targetId: rec.id, targetContentHash: await contentHash(rec), decision: 'approved',
  reviewer: { id: 'bob', type: 'human' }, decidedAt: '2026-12-02T00:00:00Z', rationale: 'Checked against the cited source.', checklist: ['sources checked'], ...over,
});
const dataWith = (extra) => ({ ...clone(d), ...extra });

describe('hashing', () => {
  it('canonicalises key order and detects any content change', async () => {
    expect(canonicalize({ b: 1, a: [2, { d: 1, c: 2 }] })).toBe('{"a":[2,{"c":2,"d":1}],"b":1}');
    expect(await contentHash({ a: 1, b: 2 })).toBe(await contentHash({ b: 2, a: 1 }));
    expect(await contentHash({ a: 1 })).not.toBe(await contentHash({ a: 2 }));
  });
});

describe('access control', () => {
  it('the browser client is read-only', () => {
    for (const a of ['ingest_raw', 'propose', 'review', 'publish', 'enable_provider', 'add_correction']) expect(canPerform({ id: 'x', type: 'browser', roles: ['maintainer'] }, a).allowed).toBe(false);
  });
  it('model actors can only propose', () => {
    const m = { id: 'llm', type: 'model', roles: ['maintainer', 'reviewer', 'publisher'] };
    expect(canPerform(m, 'propose').allowed).toBe(true);
    for (const a of ['review', 'publish', 'enable_provider', 'add_correction', 'ingest_raw']) expect(canPerform(m, a).allowed).toBe(false);
  });
  it('reviewers cannot approve their own work and must be human', () => {
    expect(canPerform(human('alice'), 'review', { record: { author: { id: 'alice' } } }).allowed).toBe(false);
    expect(canPerform(human('bob'), 'review', { record: { author: { id: 'alice' } } }).allowed).toBe(true);
    expect(canPerform({ id: 'ci', type: 'automation', roles: ['reviewer'] }, 'review').allowed).toBe(false);
  });
  it('enabling providers needs a human maintainer; roles grant only their own actions; repository writes are not an action', () => {
    expect(canPerform(human('m', ['maintainer']), 'enable_provider').allowed).toBe(true);
    expect(canPerform({ id: 'bot', type: 'automation', roles: ['maintainer'] }, 'enable_provider').allowed).toBe(false);
    expect(canPerform(human('c', ['collector']), 'publish').allowed).toBe(false);
    expect(canPerform(human('m', ['maintainer']), 'write_repository').allowed).toBe(false);
  });
});

describe('provider gate and source constraints', () => {
  it('blocks every unverified candidate provider with explicit reasons', () => {
    for (const p of d.providers.filter((x) => x.dataClass === 'live')) {
      const g = providerPublishGate(p, NOW);
      expect(g.allowed).toBe(false);
      expect(g.reasons.length).toBeGreaterThan(2);
    }
  });
  it('allows only the enabled synthetic fixture provider, labelled as a fixture', () => {
    expect(providerPublishGate(find(d.providers, 'prov_fixture_synthetic'), NOW)).toEqual({ allowed: true, reasons: [], label: 'fixture' });
  });
  function fullyVerified(p) {
    return { ...p, providerStatus: 'enabled', checks: { dataExists: 'verified', accessible: 'verified', processable: 'verified', legallyUsableInPublicAnalysis: 'verified' }, verifiedOn: '2026-11-20', lastReviewedOn: '2026-11-20', reviewer: 'maint', owner: 'maint', redistribution: 'permitted', publicDisplayAllowed: true, termsUrl: 'https://example.org/terms', documentationUrl: 'https://example.org/docs', apiOrDownloadUrl: 'https://example.org/api' };
  }
  it('a fully verified, enabled provider passes; expiry, terms changes and pausing block it again', () => {
    const p = fullyVerified(prov('prov_worldbank'));
    expect(providerPublishGate(p, NOW).allowed).toBe(true);
    expect(providerPublishGate({ ...p, verifiedOn: '2025-01-01' }, NOW).reasons.join(' ')).toContain('expired');
    expect(providerPublishGate({ ...p, termsChangedSinceReview: true }, NOW).reasons.join(' ')).toContain('paused pending');
    expect(providerPublishGate({ ...p, providerStatus: 'paused' }, NOW).allowed).toBe(false);
    expect(providerPublishGate({ ...p, redistribution: 'not_verified' }, NOW).allowed).toBe(false);
    expect(providerPublishGate({ ...p, termsUrl: null }, NOW).allowed).toBe(false);
  });
  it('ACLED and SIPRI stay blocked even if configuration is tampered with', () => {
    for (const id of ['prov_acled', 'prov_sipri']) {
      expect(HARD_BLOCKED_PROVIDERS.has(id)).toBe(true);
      const g = providerPublishGate(fullyVerified(prov(id)), NOW);
      expect(g.allowed).toBe(false);
      expect(g.reasons.join(' ')).toContain('blocked from public display');
    }
  });
  it('GDELT is discovery-only: it can never publish verified records, only unverified leads', () => {
    const g = fullyVerified(prov('prov_gdelt'));
    expect(providerPublishGate(g, NOW).reasons.join(' ')).toContain('discovery-only');
    const leads = toDiscoveryLeads(prov('prov_gdelt'), [{ title: 'Headline', url: 'https://example.org/a', seenAt: '2026-12-01' }]);
    expect(leads[0].status).toBe('unverified_lead');
    expect(() => toDiscoveryLeads(prov('prov_worldbank'), [])).toThrow();
  });
  it('UN Treaty Collection, UNTS and InforMEA are manual-review only: no automated collection', () => {
    for (const id of ['prov_un_treaty_collection', 'prov_unts', 'prov_informea']) {
      const p = prov(id);
      expect(p.accessMethod).toBe('manual-review');
      expect(providerCollectGate(fullyVerified({ ...p }), NOW).reasons.join(' ')).toContain('does not allow automated collection');
    }
  });
  it('collection also needs the credential to be present in the runner environment (by name only)', () => {
    const p = fullyVerified(prov('prov_congress_gov'));
    expect(providerCollectGate(p, NOW, {}).reasons.join(' ')).toContain('CONGRESS_API_KEY');
    expect(providerCollectGate(p, NOW, { CONGRESS_API_KEY: 'present' }).allowed).toBe(true);
  });
  it('adapters refuse to run when gated, and no adapter has a live endpoint in this MVP', async () => {
    const a = new ProviderAdapter(prov('prov_ucdp'));
    await expect(() => a.collect(NOW, {})).rejects(/not permitted/);
    const ok = new ProviderAdapter(fullyVerified(prov('prov_worldbank')));
    await expect(() => ok.collect(NOW, {})).rejects(/not implemented/);
    expect(new ProviderDisabledError('x', ['r']).reasons).toEqual(['r']);
  });
  it('manual versioned imports must pin a release and respect paused/retired state', () => {
    const p = prov('prov_ucdp');
    expect(() => manualImport(p, { records: [], retrievedAt: NOW.toISOString() })).toThrow(/pin/);
    expect(manualImport(p, { datasetRelease: '24.1', records: [], retrievedAt: NOW.toISOString() }).mode).toBe('manual-import');
    expect(() => manualImport({ ...p, providerStatus: 'paused' }, { datasetRelease: '24.1', records: [] })).toThrow();
  });
});

describe('ingestion', () => {
  it('creates idempotent snapshots with checksum, counts, versions and no secrets', async () => {
    const args = { provider: prov('prov_ucdp'), datasetRelease: '24.1', retrievedAt: '2026-12-01T00:00:00Z', query: 'manual', records: [{ id: 1 }, { id: 2 }] };
    const a = await createIngestionSnapshot(args);
    const b = await createIngestionSnapshot({ ...args, records: [{ id: 1 }, { id: 2 }] });
    expect(a.id).toBe(b.id);
    expect(a.recordCount).toBe(2);
    expect(a.checksum).toMatch(/^[0-9a-f]{64}$/);
    expect(a.stage).toBe('raw');
    expect(a.transformVersion).toContain('normalize');
    expect((await createIngestionSnapshot({ ...args, records: [{ id: 3 }] })).id).not.toBe(a.id);
  });
  it('retries with backoff then gives up; rate limiter spaces calls', async () => {
    let tries = 0; const sleeps = [];
    const v = await withRetry(async () => { tries++; if (tries < 3) throw new Error('transient'); return 'ok'; }, { retries: 3, baseMs: 10, sleep: async (ms) => sleeps.push(ms) });
    expect(v).toBe('ok'); expect(sleeps).toEqual([10, 20]);
    await expect(() => withRetry(async () => { throw new Error('boom'); }, { retries: 1, baseMs: 1, sleep: async () => {} })).rejects(/boom/);
    let t = 0; const waits = [];
    const rl = new RateLimiter({ minIntervalMs: 100, now: () => t, sleep: async (ms) => { waits.push(ms); t += ms; } });
    await rl.wait(); t += 30; await rl.wait();
    expect(waits).toEqual([70]);
  });
  it('detects likely credentials so they cannot reach snapshots', () => {
    expect(findSecrets('key = "sk-abcdefghijklmnopqrstuvwxyz123456"').length).toBeGreaterThan(0);
    expect(findSecrets('Authorization: Bearer abcdefghijklmnopqrstuvwxyz0123').length).toBeGreaterThan(0);
    expect(findSecrets('CONGRESS_API_KEY')).toEqual([]);
  });
});

describe('model workflow validation', () => {
  const evidence = { sources: { src_a: { retrievedText: 'The Assembly passed the Appropriations Bill 2026 by a recorded vote on 19 November.' } } };
  const good = () => ({ stage: 'public_action_analyst', claims: [{ claimId: 'c1', text: 'The Assembly passed the Appropriations Bill 2026 in a recorded vote.', uncertainty: 'Single source.', citations: [{ sourceId: 'src_a', excerpt: 'passed the Appropriations Bill 2026 by a recorded vote' }] }] });
  it('defines the role-separated stages', () => {
    for (const s of ['source_verifier', 'public_action_analyst', 'commitment_tracker', 'counterargument_reviewer', 'impact_analyst', 'strategic_pattern_analyst', 'forecast_analyst', 'public_explainer']) expect(WORKFLOW_STAGES.some((x) => x.id === s)).toBe(true);
  });
  it('accepts structured, cited output and still routes sensitive stages to human review', () => {
    const r = validateModelOutput(good(), evidence);
    expect(r.accepted).toBe(true);
    expect(r.route).toBe('human_review_queue');
  });
  it('rejects missing, invalid or irrelevant citations and missing uncertainty', () => {
    const noCit = good(); noCit.claims[0].citations = [];
    expect(validateModelOutput(noCit, evidence).accepted).toBe(false);
    const fake = good(); fake.claims[0].citations[0].excerpt = 'text that is not in the source';
    expect(validateModelOutput(fake, evidence).problems.join(' ')).toContain('not found');
    const unknown = good(); unknown.claims[0].citations[0].sourceId = 'src_zzz';
    expect(validateModelOutput(unknown, evidence).problems.join(' ')).toContain('not retrieved');
    const irrelevant = good(); irrelevant.claims[0].text = 'Rainfall exceeded seasonal forecasts across the highlands.';
    expect(validateModelOutput(irrelevant, evidence).problems.join(' ')).toContain('irrelevant');
    const noUnc = good(); delete noUnc.claims[0].uncertainty;
    expect(validateModelOutput(noUnc, evidence).accepted).toBe(false);
    expect(validateModelOutput({ nope: true }, evidence).route).toBe('reject');
  });
  it('allows abstention with a reason and rejects accusatory language', () => {
    const abstain = { stage: 'forecast_analyst', claims: [{ claimId: 'c1', text: 'x', uncertainty: 'u', citations: [], abstainReason: 'No retrieved evidence.' }] };
    expect(validateModelOutput(abstain, evidence).accepted).toBe(true);
    const bad = good(); bad.claims[0].text = 'The Assembly cheated the public by passing the Appropriations Bill 2026.';
    expect(validateModelOutput(bad, evidence).problems.join(' ')).toContain('language');
  });
  it('the null provider abstains and proposals can never self-approve', async () => {
    const out = await new NullModelProvider().complete({ stage: 'forecast_analyst' });
    expect(out.claims).toEqual([]);
    expect(out.abstentionReason).toContain('No model provider');
    const p = asProposal({ ...clone(find(d.patternAssessments, 'pa_fx_fishery_rpd')), reviewStatus: 'approved' }, { providerId: 'llm', stage: 'strategic_pattern_analyst', now: NOW.toISOString() });
    expect(p.reviewStatus).toBe('pending_review');
    expect(p.author.type).toBe('model');
    const q = buildReviewQueue({ patternAssessments: [p] }, SENSITIVE_COLLECTIONS);
    expect(q[0].sensitive).toBe(true);
  });
});

describe('publication review gate', () => {
  it('withholds an unreviewed live record', async () => {
    const rec = liveEntity({ reviewStatus: 'unreviewed' });
    const r = await applyPublicationGate(dataWith({ entities: [...d.entities, rec] }), { now: NOW });
    expect((r.published.entities ?? []).some((x) => x.id === rec.id)).toBe(false);
    expect(r.withheld.find((w) => w.id === rec.id).reasons.join(' ')).toContain('not approved');
  });
  it('withholds a live record marked approved when no review decision exists', async () => {
    const rec = liveEntity();
    const r = await applyPublicationGate(dataWith({ entities: [...d.entities, rec] }), { now: NOW });
    expect(r.withheld.find((w) => w.id === rec.id).reasons.join(' ')).toContain('no review decision');
  });
  it('publishes a live record with a valid, hash-bound approval by a different human', async () => {
    const rec = liveEntity();
    const dec = await decisionFor(rec);
    expect((await approvalFor('entities', rec, [dec])).approved).toBe(true);
    const r = await applyPublicationGate(dataWith({ entities: [...d.entities, rec], reviewDecisions: [dec] }), { now: NOW });
    expect(r.published.entities.some((x) => x.id === rec.id)).toBe(true);
  });
  it('invalidates an approval when the record changes afterwards', async () => {
    const rec = liveEntity();
    const dec = await decisionFor(rec);
    const edited = { ...rec, label: 'Edited after approval' };
    const r = await applyPublicationGate(dataWith({ entities: [...d.entities, edited], reviewDecisions: [dec] }), { now: NOW });
    expect(r.withheld.find((w) => w.id === rec.id).reasons.join(' ')).toContain('hash mismatch');
  });
  it('rejects self-approval, model approval and a rejected latest decision', async () => {
    const rec = liveEntity();
    expect((await approvalFor('entities', rec, [await decisionFor(rec, { reviewer: { id: 'alice', type: 'human' } })])).approved).toBe(false);
    expect((await approvalFor('entities', rec, [await decisionFor(rec, { reviewer: { id: 'llm', type: 'model' } })])).approved).toBe(false);
    const ok = await decisionFor(rec);
    const rej = await decisionFor(rec, { id: 'rd_later', decision: 'rejected', decidedAt: '2026-12-03T00:00:00Z' });
    expect((await approvalFor('entities', rec, [ok, rej])).approved).toBe(false);
  });
  it('generated high-impact content cannot bypass the gate: model-authored sensitive records stay withheld without human approval', async () => {
    const pa = { ...clone(find(d.patternAssessments, 'pa_fx_fishery_rpd')), dataClass: 'live', reviewStatus: 'approved', author: { id: 'llm', type: 'model' }, analyst: { id: 'llm', type: 'model' } };
    const r = await applyPublicationGate(dataWith({ patternAssessments: [pa] }), { now: NOW });
    expect(r.published.patternAssessments ?? []).toEqual([]);
    expect(r.withheld.find((w) => w.id === pa.id).sensitive).toBe(true);
  });
  it('withholds pending fixtures and everything that depends on a withheld record', async () => {
    const r = await applyPublicationGate(clone(d), { now: NOW });
    expect(r.withheld.map((w) => w.id).sort()).toEqual(['ke_fx_pending', 'pa_fx_press_isolation_pending']);
    const dd = clone(d);
    find(dd.claims, 'cl_fx_promise').reviewStatus = 'pending_review';
    const r2 = await applyPublicationGate(dd, { now: NOW });
    const ids = r2.withheld.map((w) => w.id);
    expect(ids.includes('cl_fx_promise')).toBe(true);
    expect(ids.includes('pc_fx_water')).toBe(true); // commitment depends on the withheld claim
    expect(ids.includes('act_fx_intro') || ids.includes('ca_fx_water')).toBe(true);
  });
  it('blocks live source records from an unverified provider and never publishes simulation-namespace data', async () => {
    const src = { ...clone(find(d.sources, 'src_fx_bill_text')), id: 'src_live_test', dataClass: 'live', reviewStatus: 'approved', providerId: 'prov_gdelt', url: 'https://example.org/a', author: { id: 'alice', type: 'human' } };
    const dec = await decisionFor(src, { targetCollection: 'sources' });
    const r = await applyPublicationGate(dataWith({ sources: [...d.sources, src], reviewDecisions: [dec] }), { now: NOW });
    expect(r.withheld.find((w) => w.id === src.id).reasons.join(' ')).toContain('provider prov_gdelt blocked');
    const sim = { ...clone(d.entities[0]), id: 'ent_sim_x', namespace: 'simulation' };
    const r2 = await applyPublicationGate(dataWith({ entities: [...d.entities, sim] }), { now: NOW });
    expect(r2.withheld.find((w) => w.id === 'ent_sim_x').reasons.join(' ')).toMatch(/schema invalid|namespace/);
  });
  it('treaty-gap claims, attribution, pattern interpretations and forecasts are classed as sensitive', () => {
    for (const c of ['coverageAssessments', 'actions', 'patternAssessments', 'forecasts', 'commitmentAssessments']) expect(SENSITIVE_COLLECTIONS.has(c)).toBe(true);
  });
});

describe('corrections', () => {
  const corr = () => clone(find(d.corrections, 'cor_fx_vote_date'));
  it('applies a published correction without erasing the prior version', async () => {
    const rec = clone(find(d.actions, 'act_fx_vote'));
    const r = await applyCorrection(rec, corr());
    expect(r.record.date).toBe('2025-11-19');
    expect(r.previous.record.date).toBe('2025-11-18');
    expect(rec.date).toBe('2025-11-18');
    expect(r.previous.hash).not.toBe(r.current.hash);
  });
  it('refuses a correction whose "from" value does not match the current record', async () => {
    const c = corr(); c.patch.from = '2000-01-01';
    await expect(() => applyCorrection(clone(find(d.actions, 'act_fx_vote')), c)).rejects(/expects/);
  });
  it('keeps full version history for corrected published records', async () => {
    const { published, history } = await applyAllCorrections({ actions: clone(d.actions) }, d.corrections);
    expect(published.actions.find((a) => a.id === 'act_fx_vote').date).toBe('2025-11-19');
    expect(history.act_fx_vote.versions).toHaveLength(2);
    expect(history.act_fx_vote.versions[0].record.date).toBe('2025-11-18');
    expect(history.act_fx_vote.versions[1].supersededBy).toBe(null);
  });
  it('unpublished corrections are not applied', async () => {
    const c = corr(); c.status = 'under_review'; c.reviewer = null; c.resolvedAt = null;
    const { history } = await applyAllCorrections({ actions: clone(d.actions) }, [c]);
    expect(Object.keys(history)).toHaveLength(0);
  });
});

describe('coverage manifest', () => {
  const m = buildCoverageManifest({ providers: d.providers, now: NOW, snapshotDate: '2026-12-08' });
  it('is generated from provider state and does not claim completeness', () => {
    expect(m.completenessClaim).toBe('none');
    expect(m.liveProviderCount).toBe(0);
    expect(m.statement).toContain('No live treaty source is enabled');
    expect(m.statement).toContain('synthetic fixtures only');
    expect(m.providers.find((p) => p.id === 'prov_fixture_synthetic').state).toBe('fixture_only');
    expect(m.providers.find((p) => p.id === 'prov_ucdp').state).toBe('candidate_not_verified');
    expect(m.exclusions.join(' ')).toContain('ACLED and SIPRI');
  });
  it('names UN-deposited or environmental treaty coverage only when those sources are enabled, verified and publishing', () => {
    expect(m.statement).not.toContain('Secretary-General');
    const p = { ...clone(find(d.providers, 'prov_un_treaty_collection')), providerStatus: 'enabled', checks: { dataExists: 'verified', accessible: 'verified', processable: 'verified', legallyUsableInPublicAnalysis: 'verified' }, verifiedOn: '2026-11-20', reviewer: 'm', redistribution: 'permitted', publicDisplayAllowed: true, termsUrl: 'https://example.org/t', documentationUrl: 'https://example.org/d', coverage: { geographic: 'Instruments deposited with the UN Secretary-General (verified scope)', language: 'en', temporal: 'to snapshot date' } };
    const live = buildCoverageManifest({ providers: [p], snapshots: [{ providerId: p.id }], now: NOW, snapshotDate: '2026-12-08' });
    expect(live.statement).toContain('Secretary-General');
    expect(live.statement).toContain('It does not prove that no agreement exists outside this coverage');
    expect(live.statement).toContain('Bilateral treaties');
    expect(live.liveProviderCount).toBe(1);
  });
  it('shows paused and retired providers as not publishing', () => {
    const paused = buildCoverageManifest({ providers: [{ ...clone(find(d.providers, 'prov_ucdp')), providerStatus: 'paused' }], now: NOW, snapshotDate: '2026-12-08' });
    expect(paused.providers[0].state).toBe('paused');
  });
});

describe('end-to-end publish (no Node.js, browser APIs only)', () => {
  it('builds every collection file, a manifest and history; the committed snapshot is current', async () => {
    const config = await fetchJson('../config/civic-signal.config.json');
    const committed = await fetchJson('../site/data/published/manifest.json');
    const prev = (await fetchJson('../site/data/published/snapshots-index.json')).snapshots;
    const out = await buildSnapshot({ data: clone(d), config, now: new Date(committed.generatedAt), previousIndex: prev });
    for (const n of COLLECTION_NAMES) expect(typeof out.files[`${n}.json`]).toBe('string');
    expect(out.report.integrityErrors).toEqual([]);
    expect(out.report.secretHits).toEqual([]);
    expect(out.manifest.contentHash).toBe(committed.contentHash); // fails if published JSON is stale relative to the reviewed store
    expect(out.manifest.dataMode).toBe('synthetic_fixtures_only');
    expect(out.manifest.withheld.map((w) => w.id).sort()).toEqual(['ke_fx_pending', 'pa_fx_press_isolation_pending']);
  });
  it('is deterministic for fixed inputs', async () => {
    const config = await fetchJson('../config/civic-signal.config.json');
    const a = await buildSnapshot({ data: clone(d), config, now: NOW });
    const b = await buildSnapshot({ data: clone(d), config, now: NOW });
    expect(a.files['manifest.json']).toBe(b.files['manifest.json']);
    expect(a.files['claims.json']).toBe(b.files['claims.json']);
  });
  it('blocks the whole snapshot if a credential-like string appears in content', async () => {
    const config = await fetchJson('../config/civic-signal.config.json');
    const dd = clone(d);
    find(dd.claims, 'cl_fx_promise').uncertainty = 'api_key = "abcdefghijklmnop1234567890"';
    await expect(() => buildSnapshot({ data: dd, config, now: NOW })).rejects(/secret/);
  });
});
