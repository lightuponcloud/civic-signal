// Corrections: append-only. The prior published version is retained in the record history.
import { contentHash } from './hash.js';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export async function applyCorrection(record, correction) {
  if (correction.status !== 'published' || !correction.patch) throw new Error('only published corrections with a patch can be applied');
  const { field, from, to } = correction.patch;
  if (!(field in record)) throw new Error(`field "${field}" does not exist on ${record.id}`);
  if (!same(record[field], from)) throw new Error(`correction ${correction.id} expects "${field}" to be ${JSON.stringify(from)} but it is ${JSON.stringify(record[field])}`);
  const corrected = { ...record, [field]: to, updatedAt: correction.resolvedAt > record.updatedAt ? correction.resolvedAt : record.updatedAt };
  return {
    record: corrected,
    previous: { version: 1, hash: await contentHash(record), record, supersededBy: correction.id },
    current: { version: 2, hash: await contentHash(corrected), correctionId: correction.id },
  };
}

// Applies every published correction to published records; returns the corrected set + a history map.
export async function applyAllCorrections(published, corrections) {
  const history = {};
  const out = {};
  for (const [name, recs] of Object.entries(published)) out[name] = recs.map((r) => r);
  const byTarget = new Map();
  for (const c of corrections.filter((x) => x.status === 'published' && x.patch)) {
    if (!byTarget.has(c.targetId)) byTarget.set(c.targetId, []);
    byTarget.get(c.targetId).push(c);
  }
  for (const [name, recs] of Object.entries(out)) {
    for (let k = 0; k < recs.length; k++) {
      const list = byTarget.get(recs[k].id);
      if (!list) continue;
      let rec = recs[k];
      const versions = [];
      for (const c of list.sort((a, b) => a.resolvedAt.localeCompare(b.resolvedAt))) {
        const r = await applyCorrection(rec, c);
        versions.push({ ...r.previous, version: versions.length + 1 });
        rec = r.record;
      }
      versions.push({ version: versions.length + 1, hash: await contentHash(rec), record: rec, supersededBy: null });
      history[rec.id] = { collection: name, versions };
      recs[k] = rec;
    }
  }
  return { published: out, history };
}
