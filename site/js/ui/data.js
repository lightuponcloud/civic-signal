// Loads the live layer (machine-derived JSON served next to the site). Every file is re-validated in the browser; anything that fails is not shown.
// This is the only module that makes network requests, and only to same-origin static files.
import { validate } from '../schemas/s.js';
import { KpiFile, LandmarkFile, OrgFile, SignalFile, DyadFile } from '../schemas/live.js';
import { lintLanguage } from '../lib/language.js';

export const LIVE_BASE = new URL('../../data/live/', import.meta.url); // resolves under any GitHub Pages base path

async function getLive(name, fetchFn) {
  const res = await fetchFn(new URL(name, LIVE_BASE));
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  return res.json();
}

// KPIs are required; landmarks and machine-read reports are optional.
export async function loadLive(fetchFn = (u) => fetch(u, { cache: 'no-cache' })) {
  const kpis = await getLive('kpis.json', fetchFn);
  const v = validate(KpiFile, kpis);
  if (!v.ok) throw new Error(`kpis.json failed validation: ${v.issues[0].path}: ${v.issues[0].message}`);
  let landmarks = null;
  try {
    const raw = await getLive('landmarks.json', fetchFn);
    if (validate(LandmarkFile, raw).ok) landmarks = raw;
  } catch { /* optional */ }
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

export async function loadDyads(fetchFn = (u) => fetch(u, { cache: 'no-cache' })) {
  const raw = await getLive('dyads.json', fetchFn);
  const v = validate(DyadFile, raw);
  if (!v.ok) throw new Error(`dyads.json failed validation: ${v.issues[0].path}: ${v.issues[0].message}`);
  return raw;
}
let dyadsPromise = null;
export const dyadsOnce = () => (dyadsPromise ??= loadDyads().catch((e) => { dyadsPromise = null; throw e; }));

let orgsPromise = null;
export const orgsOnce = () => (orgsPromise ??= loadOrgs().catch((e) => { orgsPromise = null; throw e; }));

let livePromise = null;
export const liveOnce = () => (livePromise ??= loadLive().catch((e) => { livePromise = null; throw e; }));