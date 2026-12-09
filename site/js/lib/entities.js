// Country/entity alias resolution, succession and conflict-dataset comparison. Pure, browser-safe.

export const normalizeName = (str) =>
  str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

export function buildAliasIndex(entities) {
  const index = new Map();
  for (const e of entities) {
    for (const name of [e.label, ...e.aliases]) {
      const key = normalizeName(name);
      if (!index.has(key)) index.set(key, new Set());
      index.get(key).add(e.id);
    }
  }
  return index;
}

export const validOn = (entity, date) =>
  (!entity.validFrom || entity.validFrom <= date) && (!entity.validTo || entity.validTo >= date);

// Returns { status: 'unique'|'ambiguous'|'unknown', matches: [entity] }. Ambiguity is surfaced, never guessed.
export function resolveAlias(name, entities, index, onDate = null) {
  const ids = [...(index.get(normalizeName(name)) ?? [])];
  let matches = entities.filter((e) => ids.includes(e.id));
  if (onDate) {
    const valid = matches.filter((e) => validOn(e, onDate));
    if (valid.length) matches = valid;
  }
  if (matches.length === 0) return { status: 'unknown', matches: [] };
  return { status: matches.length === 1 ? 'unique' : 'ambiguous', matches };
}

// Succession: reports documented links but never substitutes a successor for a historical party.
export function describeSuccession(entityId, entities) {
  const byId = new Map(entities.map((e) => [e.id, e]));
  const e = byId.get(entityId);
  if (!e) return null;
  return {
    entity: e,
    possibleSuccessors: e.successorIds.map((id) => byId.get(id)).filter(Boolean),
    possiblePredecessors: e.predecessorIds.map((id) => byId.get(id)).filter(Boolean),
    note: e.successionNote ?? 'No succession information recorded.',
    equatedWithPresentDay: false,
  };
}

// Crosswalk lookup preserving original IDs and labels.
export function crosswalkFor(originalId, dataset, crosswalks) {
  return crosswalks.filter((c) => c.originalId === originalId && c.sourceDataset === dataset);
}

export function crosswalkOnDate(crosswalk, date) {
  return (!crosswalk.validFrom || crosswalk.validFrom <= date) && (!crosswalk.validTo || crosswalk.validTo >= date);
}

// ---- Conflict datasets: never merged into one score ----
export function groupConflictsByDataset(conflicts) {
  const groups = new Map();
  for (const c of conflicts) {
    const key = `${c.datasetId}@${c.datasetRelease}`;
    if (!groups.has(key)) groups.set(key, { datasetId: c.datasetId, release: c.datasetRelease, definition: c.definition, threshold: c.threshold, inclusionCriteria: c.inclusionCriteria, records: [] });
    groups.get(key).records.push(c);
  }
  return [...groups.values()];
}

export function countsByDataset(conflicts) {
  return groupConflictsByDataset(conflicts).map((g) => ({
    datasetId: g.datasetId, release: g.release, threshold: g.threshold,
    recordCount: g.records.length,
    // A count is only meaningful with its unit; we report per-dataset sums only when the unit is identical.
    countSum: new Set(g.records.map((r) => r.countUnit)).size === 1 ? g.records.reduce((n, r) => n + (r.eventOrBattleDeathCount ?? 0), 0) : null,
    unit: new Set(g.records.map((r) => r.countUnit)).size === 1 ? g.records[0].countUnit : null,
  }));
}

// Refuses to combine incompatible datasets into a single number.
export function combineCounts(conflicts) {
  const keys = new Set(conflicts.map((c) => `${c.datasetId}@${c.datasetRelease}|${c.countUnit}`));
  if (keys.size > 1) throw new Error('Refusing to add counts from incompatible datasets/definitions into one score.');
  return conflicts.reduce((n, r) => n + (r.eventOrBattleDeathCount ?? 0), 0);
}
