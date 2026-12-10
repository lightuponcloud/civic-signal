// Loads published, static snapshots. Every record is re-validated in the browser; invalid records are dropped and counted.
import { COLLECTIONS, COLLECTION_NAMES } from '../schemas/index.js';
import { validate } from '../schemas/s.js';
import { indexById } from '../lib/evidence.js';
import { KpiFile, LandmarkFile, OrgFile, SignalFile } from '../schemas/live.js';
import { lintLanguage } from '../lib/language.js';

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

export const LIVE_BASE = new URL('../../data/live/', import.meta.url); // machine-derived layer, separate from the reviewed snapshot

async function getLive(name, fetchFn) {
  const res = await fetchFn(new URL(name, LIVE_BASE));
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  return res.json();
}

// Loads and re-validates the live KPI layer. Landmarks are optional: the KPI views work without them.
export async function loadLive(fetchFn = (u) => fetch(u, { cache: 'no-cache' })) {
  const kpis = await getLive('kpis.json', fetchFn);
  const v = validate(KpiFile, kpis);
  if (!v.ok) throw new Error(`kpis.json failed validation: ${v.issues[0].path}: ${v.issues[0].message}`);
  let landmarks = null;
  try {
    const raw = await getLive('landmarks.json', fetchFn);
    const lv = validate(LandmarkFile, raw);
    if (lv.ok) landmarks = raw;
  } catch { /* optional */ }
  // Machine-read reports are optional. Anything that fails the schema or the language rules is dropped, never shown.
  let signals = [];
  try {
    const raw = await getLive('signals.json', fetchFn);
    if (validate(SignalFile, raw).ok) signals = raw.signals.filter((x) => lintLanguage(x.summary).length === 0);
  } catch { /* optional */ }
  return { kpis, landmarks, signals };
}

export async function loadOrgs(fetchFn = (u) => fetch(u, { cache: 'no-cache' })) {
  const raw = await getLive('orgs.json', fetchFn);
  const v = validate(OrgFile, raw);
  if (!v.ok) throw new Error(`orgs.json failed validation: ${v.issues[0].path}: ${v.issues[0].message}`);
  return raw;
}

let orgsPromise = null;
export const orgsOnce = () => (orgsPromise ??= loadOrgs().catch((e) => { orgsPromise = null; throw e; }));

let livePromise = null;
export const liveOnce = () => (livePromise ??= loadLive().catch((e) => { livePromise = null; throw e; }));

// Resolve claim ids to claims with their sources, for provenance display.
export function claimsWithSources(store, claimIds) {
  return claimIds.map((id) => store.by.claims.get(id)).filter(Boolean).map((claim) => ({
    claim, sources: claim.sourceRefs.map((r) => ({ ref: r, source: store.by.sources.get(r.sourceId) })),
  }));
}
