// Loads published, static snapshots. Every record is re-validated in the browser; invalid records are dropped and counted.
import { COLLECTIONS, COLLECTION_NAMES } from '../schemas/index.js';
import { validate } from '../schemas/s.js';
import { indexById } from '../lib/evidence.js';

export const DATA_BASE = new URL('../../data/published/', import.meta.url); // resolves under any GitHub Pages base path
export const nowDate = () => (globalThis.__CIVIC_SIGNAL_NOW__ ? new Date(globalThis.__CIVIC_SIGNAL_NOW__) : new Date());

async function getJson(name, fetchFn) {
  const res = await fetchFn(new URL(name, DATA_BASE));
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  return res.json();
}

export async function loadStore(fetchFn = (u) => fetch(u, { cache: 'no-cache' })) {
  const manifest = await getJson('manifest.json', fetchFn);
  const history = await getJson('history.json', fetchFn).catch(() => ({ records: {} }));
  const data = {};
  const rejected = [];
  await Promise.all(COLLECTION_NAMES.map(async (name) => {
    const body = await getJson(`${name}.json`, fetchFn);
    data[name] = [];
    for (const rec of body.records) {
      const v = validate(COLLECTIONS[name], rec);
      if (v.ok && rec.namespace === 'real_world') data[name].push(rec);
      else rejected.push({ collection: name, id: rec?.id, issue: v.issues[0]?.message ?? 'wrong namespace' });
    }
  }));
  const by = Object.fromEntries(COLLECTION_NAMES.map((n) => [n, indexById(data[n])]));
  return { manifest, history: history.records ?? {}, data, by, rejected };
}

// Resolve claim ids to claims with their sources, for provenance display.
export function claimsWithSources(store, claimIds) {
  return claimIds.map((id) => store.by.claims.get(id)).filter(Boolean).map((claim) => ({
    claim, sources: claim.sourceRefs.map((r) => ({ ref: r, source: store.by.sources.get(r.sourceId) })),
  }));
}
