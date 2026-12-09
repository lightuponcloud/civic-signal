import { describe, it, expect } from './harness.js';
import { COLLECTIONS, COLLECTION_NAMES } from '../site/js/schemas/index.js';
import { validate } from '../site/js/schemas/s.js';
import { fetchJson, reviewed } from './util.js';

describe('published snapshot (what the site serves)', () => {
  it('has a manifest that states it is synthetic fixtures only and not live monitoring', async () => {
    const m = await fetchJson('../site/data/published/manifest.json');
    expect(m.dataMode).toBe('synthetic_fixtures_only');
    expect(m.scopeStatement).toContain('ONLY clearly labeled synthetic fixtures');
    expect(m.scopeStatement).toContain('not live monitoring');
    expect(m.coverage.liveProviderCount).toBe(0);
    expect(m.coverage.completenessClaim).toBe('none');
    expect(m.snapshotDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(m.staleAfterDays).toBeGreaterThan(0);
  });
  it('contains only real-world-namespace records that all validate, and every record is a labelled fixture', async () => {
    const failures = [];
    for (const name of COLLECTION_NAMES) {
      const body = await fetchJson(`../site/data/published/${name}.json`);
      expect(body.collection).toBe(name);
      for (const rec of body.records) {
        const v = validate(COLLECTIONS[name], rec);
        if (!v.ok) failures.push(`${name}/${rec.id}: ${v.issues[0].path}: ${v.issues[0].message}`);
        expect(rec.namespace).toBe('real_world');
        if (name !== 'providers') expect(rec.dataClass).toBe('fixture');
      }
    }
    expect(failures).toEqual([]);
  });
  it('excludes unreviewed and model-proposed records', async () => {
    const pa = (await fetchJson('../site/data/published/patternAssessments.json')).records;
    expect(pa.some((a) => a.id === 'pa_fx_press_isolation_pending')).toBe(false);
    const ke = (await fetchJson('../site/data/published/knowledgeEdges.json')).records;
    expect(ke.some((e) => e.id === 'ke_fx_pending')).toBe(false);
    for (const name of COLLECTION_NAMES) for (const r of (await fetchJson(`../site/data/published/${name}.json`)).records) {
      if (name === 'providers') continue;
      expect(['synthetic_fixture', 'approved'].includes(r.reviewStatus)).toBe(true);
    }
  });
  it('lists withheld records and the review queue openly', async () => {
    const m = await fetchJson('../site/data/published/manifest.json');
    expect(m.withheld.length).toBe(2);
    expect(m.reviewQueue.length).toBe(2);
    expect(m.reviewQueue.every((q) => q.reviewStatus === 'pending_review')).toBe(true);
  });
  it('keeps the earlier version of a corrected record in history.json', async () => {
    const h = await fetchJson('../site/data/published/history.json');
    expect(h.records.act_fx_vote.versions.map((v) => v.record?.date ?? 'current')).toEqual(['2025-11-18', '2025-11-19']);
    const acts = (await fetchJson('../site/data/published/actions.json')).records;
    expect(acts.find((a) => a.id === 'act_fx_vote').date).toBe('2025-11-19');
  });
  it('never contains a credential-like string or an https URL outside the reserved .invalid fixtures and registry leads', async () => {
    for (const name of [...COLLECTION_NAMES, 'manifest', 'history']) {
      const text = JSON.stringify(await fetchJson(`../site/data/published/${name}.json`));
      expect(/sk-[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|Bearer\s+[A-Za-z0-9._-]{20,}/.test(text)).toBe(false);
      for (const m of text.matchAll(/https:\/\/([a-z0-9.-]+)/g)) {
        const host = m[1];
        expect(host.endsWith('.invalid') || ['ucdp.uu.se', 'data.worldbank.org', 'www.congress.gov', 'www.gdeltproject.org', 'treaties.un.org', 'www.informea.org', 'correlatesofwar.org', 'comtrade.un.org', 'www.sipri.org', 'acleddata.com'].includes(host)).toBe(true);
      }
    }
  });
});

describe('synthetic fixtures are clearly synthetic', () => {
  it('uses fictional entities, reserved .invalid URLs and ISO user-assigned codes', () => {
    const d = reviewed();
    for (const s of d.sources) expect(new URL(s.url).hostname.endsWith('.invalid')).toBe(true);
    for (const e of d.entities) expect(e.iso3).toMatch(/^X[A-Z]{2}$/);
    for (const o of d.officials) expect(o.name).toContain('(synthetic)');
  });
  it('covers each required scenario: positive, negative and insufficient pattern examples; a stale watch item; an unresolved overdue forecast; a correction; a coverage-incomplete gap', async () => {
    const d = reviewed();
    const st = new Set(d.patternAssessments.map((a) => a.status));
    for (const s of ['possible_fit', 'weak_fit', 'not_enough_evidence', 'candidate_pattern']) expect(st.has(s)).toBe(true);
    expect(d.corrections.some((c) => c.status === 'published')).toBe(true);
    const gaps = (await fetchJson('../site/data/published/coverageAssessments.json')).records.map((g) => g.result);
    for (const r of ['qualifying_agreement_found', 'no_qualifying_agreement_found_in_covered_sources', 'coverage_incomplete', 'not_evaluated_no_documented_conflict']) expect(gaps.includes(r)).toBe(true);
    expect(d.commitmentAssessments.map((a) => a.status).sort()).toEqual(['not yet due', 'partially evidenced', 'record does not show fulfillment']);
  });
});
