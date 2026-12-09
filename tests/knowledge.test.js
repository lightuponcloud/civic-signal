import { describe, it, expect } from './harness.js';
import { validateEdge, isEstablished, edgeSentence } from '../site/js/lib/knowledge.js';
import { COLLECTIONS } from '../site/js/schemas/index.js';
import { RELATIONS, RELATION_TEXT, EDGE_BASES } from '../site/js/schemas/knowledge.js';
import { validate } from '../site/js/schemas/s.js';
import { indexById, checkClaimCitations, claimsAreCited, isStale, effectiveWatchStatus, snapshotFreshness, ageInDays } from '../site/js/lib/evidence.js';
import { reviewed, clone, find } from './util.js';

const d = reviewed();
const nodes = indexById(d.knowledgeNodes);

describe('knowledge tree', () => {
  it('every fixture edge respects the event/achievement -> mechanism -> theory -> analogy -> evidence -> caveat chain', () => {
    for (const e of d.knowledgeEdges) expect(validateEdge(e, nodes)).toEqual([]);
  });
  it('labels every relationship and node as empirical, theoretical, simulated or editorial', () => {
    for (const x of [...d.knowledgeEdges, ...d.knowledgeNodes]) expect(EDGE_BASES.includes(x.basis)).toBe(true);
    for (const r of RELATIONS) expect(typeof RELATION_TEXT[r]).toBe('string');
  });
  it('edges touching a simulated node can never be empirical or link to real-world evidence', () => {
    const e = clone(find(d.knowledgeEdges, 'ke_fx_1')); e.basis = 'empirical';
    expect(validateEdge(e, nodes).length).toBeGreaterThan(0);
    const bad = { ...clone(find(d.knowledgeEdges, 'ke_fx_1')), id: 'ke_bad', toId: 'kn_fx_evidence_fish' };
    expect(validateEdge(bad, nodes).join(' ')).toContain('simulated');
    const toEvent = { ...clone(find(d.knowledgeEdges, 'ke_fx_1')), id: 'ke_bad2', toId: 'kn_fx_event_overfish' };
    expect(validateEdge(toEvent, nodes).length).toBeGreaterThan(0);
  });
  it('rejects backwards links in the chain', () => {
    const e = { ...clone(find(d.knowledgeEdges, 'ke_fx_3')), id: 'ke_back', fromId: 'kn_fx_theory_rpd', toId: 'kn_fx_mech_future' };
    expect(validateEdge(e, nodes).join(' ')).toContain('against the chain');
  });
  it('schema: empirical links need claims; "illustrates" cannot back an empirical edge; game achievements must be simulated', () => {
    const e = clone(find(d.knowledgeEdges, 'ke_fx_2')); e.claimIds = [];
    expect(validate(COLLECTIONS.knowledgeEdges, e).ok).toBe(false);
    const f = clone(find(d.knowledgeEdges, 'ke_fx_2')); f.relation = 'illustrates';
    expect(validate(COLLECTIONS.knowledgeEdges, f).ok).toBe(false);
    const n = clone(find(d.knowledgeNodes, 'kn_fx_run_coop')); n.basis = 'empirical';
    expect(validate(COLLECTIONS.knowledgeNodes, n).ok).toBe(false);
    const m = clone(find(d.knowledgeNodes, 'kn_fx_mech_future')); m.simulationRunRef = 'run_abc';
    expect(validate(COLLECTIONS.knowledgeNodes, m).ok).toBe(false);
  });
  it('model-proposed links are not "established" until reviewed', () => {
    const pending = find(d.knowledgeEdges, 'ke_fx_pending');
    expect(isEstablished(pending)).toBe(false);
    expect(isEstablished({ reviewStatus: 'approved' })).toBe(true);
    expect(d.knowledgeEdges.filter(isEstablished).length).toBe(d.knowledgeEdges.length - 1);
  });
  it('uses measured language ("consistent with", "illustrates", "may resemble")', () => {
    expect(edgeSentence(find(d.knowledgeEdges, 'ke_fx_2'), nodes)).toContain('is consistent with');
    expect(edgeSentence(find(d.knowledgeEdges, 'ke_fx_1'), nodes)).toContain('illustrates');
    expect(edgeSentence(find(d.knowledgeEdges, 'ke_fx_4'), nodes)).toContain('may resemble');
  });
});

describe('citation enforcement and stale data', () => {
  const sources = indexById(d.sources);
  const claim = () => clone(find(d.claims, 'cl_fx_promise'));
  it('accepts well-cited fixture claims', () => {
    expect(claimsAreCited(d.claims.map((c) => c.id), indexById(d.claims), sources)).toEqual([]);
  });
  it('rejects a claim citing an unknown source', () => {
    const c = claim(); c.sourceRefs[0].sourceId = 'src_missing';
    expect(checkClaimCitations(c, sources).join(' ')).toContain('unknown source');
  });
  it('treats headlines as discovery signals: they cannot support facts, causal or forecast claims', () => {
    const c = claim(); c.sourceRefs[0].sourceId = 'src_fx_headline_1';
    expect(checkClaimCitations(c, sources).join(' ')).toContain('headline');
    const f = { ...claim(), kind: 'forecast' };
    f.sourceRefs[0].sourceId = 'src_fx_headline_1';
    expect(checkClaimCitations(f, sources).length).toBeGreaterThan(0);
  });
  it('requires publisher, title, publication date, URL and retrieval timestamp on sources', () => {
    const s = clone(find(d.sources, 'src_fx_bill_text'));
    for (const k of ['publisher', 'title', 'publishedAt', 'url', 'retrievedAt']) { const x = clone(s); delete x[k]; expect(validate(COLLECTIONS.sources, x).ok).toBe(false); }
    const early = new Map([[s.id, { ...s, retrievedAt: '1999-01-01T00:00:00Z' }]]);
    expect(checkClaimCitations({ kind: 'fact', sourceRefs: [{ sourceId: s.id, excerpt: 'x' }] }, early).join(' ')).toContain('retrieved before publication');
  });
  it('computes staleness and shows stale watch signals as "stale" rather than their recorded status', () => {
    const now = new Date('2026-12-08T09:00:00Z');
    expect(isStale('2026-04-02', 60, now)).toBe(true);
    expect(isStale('2026-12-01', 45, now)).toBe(false);
    const old = find(d.watchSignals, 'ws_fx_release_notice');
    const eff = effectiveWatchStatus(old, now);
    expect(eff.status).toBe('stale');
    expect(eff.recorded).toBe('observed');
    expect(effectiveWatchStatus(find(d.watchSignals, 'ws_fx_report_page'), now).status).toBe('not yet observed');
    expect(effectiveWatchStatus(old, new Date('2026-04-10T00:00:00Z')).status).toBe('observed');
  });
  it('flags a snapshot older than its freshness window', () => {
    expect(snapshotFreshness('2026-12-08T09:00:00Z', new Date('2026-12-10T09:00:00Z'), 14).stale).toBe(false);
    expect(snapshotFreshness('2026-12-08T09:00:00Z', new Date('2027-02-10T09:00:00Z'), 14).stale).toBe(true);
    expect(ageInDays('2026-12-08T00:00:00Z', new Date('2026-12-10T00:00:00Z'))).toBe(2);
  });
  it('watch signals state source dates, scope, uncertainty, what they cannot establish, and valid statuses', () => {
    for (const s of d.watchSignals) {
      expect(s.cannotEstablish.length).toBeGreaterThan(10);
      expect(s.uncertainty.length).toBeGreaterThan(3);
      expect(s.lastChecked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(s.neutralQuestions.length).toBeGreaterThan(0);
      expect(s.sourceIds.length).toBeGreaterThan(0);
    }
    const statuses = new Set(d.watchSignals.map((s) => s.recordedStatus));
    for (const x of ['observed', 'not yet observed', 'contradicted', 'uncertain']) expect(statuses.has(x)).toBe(true);
  });
});
