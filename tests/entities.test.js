import { describe, it, expect } from './harness.js';
import { buildAliasIndex, resolveAlias, describeSuccession, crosswalkFor, groupConflictsByDataset, countsByDataset, combineCounts, normalizeName, crosswalkOnDate } from '../site/js/lib/entities.js';
import { COLLECTIONS } from '../site/js/schemas/index.js';
import { validate } from '../site/js/schemas/s.js';
import { reviewed, clone, find } from './util.js';

const d = reviewed();
const index = buildAliasIndex(d.entities);

describe('country alias and succession mapping', () => {
  it('normalises names (case, accents, punctuation)', () => {
    expect(normalizeName('  Rep\u00fablic-of  Aldoria! ')).toBe('republic of aldoria');
  });
  it('resolves unique aliases', () => {
    const r = resolveAlias('Aldorian Republic', d.entities, index);
    expect(r.status).toBe('unique');
    expect(r.matches[0].id).toBe('ent_aldoria');
  });
  it('surfaces ambiguity instead of guessing: "Veldmark" names both a historical federation and an alias of Northveld', () => {
    expect(resolveAlias('Veldmark', d.entities, index).status).toBe('ambiguous');
  });
  it('uses validity dates to disambiguate without equating entities', () => {
    expect(resolveAlias('Veldmark', d.entities, index, '1980-01-01').matches.map((e) => e.id)).toEqual(['ent_veldmark']);
    expect(resolveAlias('Veldmark', d.entities, index, '2010-01-01').matches.map((e) => e.id)).toEqual(['ent_northveld']);
  });
  it('reports unknown names as unknown', () => {
    expect(resolveAlias('Atlantis', d.entities, index).status).toBe('unknown');
  });
  it('lists possible successors but never equates a dissolved entity with a present-day state', () => {
    const s = describeSuccession('ent_veldmark', d.entities);
    expect(s.possibleSuccessors.map((e) => e.id)).toEqual(['ent_northveld', 'ent_southveld']);
    expect(s.equatedWithPresentDay).toBe(false);
    expect(s.note).toContain('does not equate');
  });
  it('schema: succession links need a rationale; historical states need an end date', () => {
    const e = clone(find(d.entities, 'ent_veldmark'));
    e.successionNote = null;
    expect(validate(COLLECTIONS.entities, e).ok).toBe(false);
    const f = clone(find(d.entities, 'ent_veldmark'));
    f.validTo = null;
    expect(validate(COLLECTIONS.entities, f).ok).toBe(false);
  });
  it('crosswalks preserve original IDs/labels and allow contested and unresolved mappings', () => {
    const a = crosswalkFor('A-051', 'fx-conflict-a', d.crosswalks)[0];
    expect(a.originalLabel).toBe('Veldmark (successor forces, unspecified)');
    expect(a.mappingStatus).toBe('contested');
    expect(a.confidence).toBe('low');
    const u = crosswalkFor('A-999', 'fx-conflict-a', d.crosswalks)[0];
    expect(u.mappingStatus).toBe('unresolved');
    expect(u.entityId).toBe(null);
    const bad = clone(u); bad.entityId = 'ent_aldoria';
    expect(validate(COLLECTIONS.crosswalks, bad).ok).toBe(false);
    const veld = find(d.crosswalks, 'cw_fx_a_veldmark');
    expect(crosswalkOnDate(veld, '1980-01-01')).toBe(true);
    expect(crosswalkOnDate(veld, '1995-01-01')).toBe(false);
  });
});

describe('historical conflicts and incompatible datasets', () => {
  it('records the definition, threshold, release and period for each dataset group', () => {
    const groups = groupConflictsByDataset(d.conflicts);
    expect(groups.map((g) => g.datasetId).sort()).toEqual(['fx-conflict-a', 'fx-conflict-b']);
    for (const g of groups) { expect(g.definition.length).toBeGreaterThan(10); expect(g.threshold.length).toBeGreaterThan(5); expect(g.release).toBe('2026.0-fixture'); }
    for (const c of d.conflicts) expect(c.periodStart <= (c.periodEnd ?? '9999-01-01')).toBe(true);
  });
  it('never merges counts across datasets', () => {
    const per = countsByDataset(d.conflicts);
    expect(per).toHaveLength(2);
    expect(per.find((p) => p.datasetId === 'fx-conflict-b').unit).toContain('lethal events');
    expect(() => combineCounts(d.conflicts)).toThrow(/incompatible/);
    expect(combineCounts(d.conflicts.filter((c) => c.datasetId === 'fx-conflict-a'))).toBe(1200 + 800 + 300 + 60);
  });
  it('counts require a unit; every conflict actor keeps its source ID and label', () => {
    const c = clone(d.conflicts[0]); c.countUnit = null;
    expect(validate(COLLECTIONS.conflicts, c).ok).toBe(false);
    for (const r of d.conflicts) for (const a of r.sourceActors) { expect(a.originalId.length).toBeGreaterThan(0); expect(a.originalLabel.length).toBeGreaterThan(0); }
  });
});
