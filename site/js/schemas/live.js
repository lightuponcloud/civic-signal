// Schema for the machine-derived "live" layer (site/data/live/*.json). This layer is separate from the reviewed evidence store:
// it is produced by automated pipelines from retrieved sources, and every file is re-validated in the browser before display.
import { s } from './s.js';

const num = s.nullable(s.number());
const series = s.array(num, { max: 400 });
const projectionPoint = s.object({ value: num, lo80: num, hi80: num, lo95: num, hi95: num });
const kpiBlock = s.object({ series, projection: s.record(projectionPoint) });
const backtestRow = s.nullable(s.object({ model: s.enum(['persistence', 'reversion']), skillVsPersistence: num, q80: num, q95: num, cases: s.number({ int: true, min: 0 }), mae: s.record(num) }));

export const KpiFile = s.object({
  meta: s.object({
    generatedAtUtc: s.datetime(), source: s.text(1, 300), dataFrom: s.date(), dataTo: s.date(), windowWeeks: s.number({ int: true, min: 1 }), stepWeeks: s.number({ int: true, min: 1 }),
    countriesAnalysed: s.number({ int: true, min: 1 }), dataGaps: s.array(s.object({ from: s.date(), to: s.date(), weeks: s.number({ int: true, min: 1 }) })),
    windowCoverage: s.array(num), windowEnds: s.array(s.date(), { min: 8, max: 400 }), version: s.text(1, 60), notes: s.array(s.text(1, 400), { max: 20 }),
  }),
  kpis: s.array(s.object({
    id: s.id(), title: s.text(1, 80), plain: s.text(1, 400), direction: s.enum(['higher_better', 'lower_better', 'neutral']), formula: s.text(1, 300), backtest: s.record(backtestRow),
  }), { min: 1, max: 20 }),
  world: s.record(kpiBlock),
  countries: s.array(s.object({ code: s.string({ min: 3, max: 3 }), name: s.text(1, 80), eventsLatestYear: s.number({ int: true, min: 0 }), kpis: s.record(kpiBlock) }), { min: 1, max: 200 }),
  network: s.opt(s.object({ windowEnd: s.date(), nodes: s.array(s.string({ min: 3, max: 3 }), { max: 100 }), edges: s.array(s.object({ a: s.string({ min: 3, max: 3 }), b: s.string({ min: 3, max: 3 }), tone: num, toneYearAgo: num, events: s.number({ int: true, min: 0 }) }), { max: 3000 }) })),
}, (v, _p, _i, fail) => {
  const n = v.meta.windowEnds.length;
  if (v.meta.windowCoverage.length !== n) fail(['meta', 'windowCoverage'], 'must have one entry per window');
  for (const [id, b] of Object.entries(v.world)) if (b.series.length !== n) fail(['world', id], 'series length must equal the number of windows');
  for (const [i, c] of v.countries.entries()) for (const [id, b] of Object.entries(c.kpis)) if (b.series.length !== n) fail(['countries', i, 'kpis', id], 'series length must equal the number of windows');
  const ids = new Set(v.kpis.map((k) => k.id));
  for (const id of Object.keys(v.world)) if (!ids.has(id)) fail(['world', id], 'unknown KPI id');
});

const excerpt = s.object({
  docId: s.string({ min: 3, max: 80 }), quote: s.text(1, 300), found: s.boolean(), match: s.opt(s.text(1, 60)), why: s.opt(s.text(1, 200)),
  tier: s.opt(s.enum(['primary', 'secondary'])), publisher: s.opt(s.text(1, 200)), title: s.opt(s.text(1, 300)), publishedAt: s.opt(s.nullable(s.date())), sourceUrl: s.opt(s.nullable(s.text(1, 600))),
  retrievedAtUtc: s.opt(s.datetime()), retrievalMethod: s.opt(s.text(1, 40)), sha256: s.opt(s.string({ min: 64, max: 64 })), archiveSnapshot: s.opt(s.text(1, 20)), revisionId: s.opt(s.number({ int: true })), permalink: s.opt(s.text(1, 400)),
});

export const LandmarkFile = s.object({
  caseStudy: s.text(1, 60), generatedAtUtc: s.datetime(), counts: s.record(s.number({ int: true, min: 0 })), sourceProblems: s.array(s.text(1, 300)),
  events: s.array(s.object({
    id: s.id(), date: s.date(), dateEnd: s.opt(s.date()), effectiveDate: s.opt(s.date()), dateKind: s.text(1, 30), actors: s.array(s.string({ min: 3, max: 3 }), { min: 1, max: 12 }), category: s.text(1, 40),
    title: s.text(1, 300), status: s.enum(['verified_quote', 'excerpt_mismatch', 'lead']), bestTier: s.nullable(s.enum(['primary', 'secondary', 'mixed'])), excerpts: s.array(excerpt, { max: 10 }), sourceHint: s.opt(s.text(1, 300)),
  }), { max: 500 }),
});

const optNum = s.nullable(s.number());
export const OrgFile = s.object({
  meta: s.object({ generatedAtUtc: s.datetime(), membershipSource: s.text(1, 200), eventSource: s.text(1, 200), windowEnds: s.array(s.date(), { min: 8, max: 400 }), version: s.text(1, 60), design: s.array(s.text(1, 500), { max: 10 }) }),
  organizations: s.array(s.object({
    id: s.string({ pattern: /^[a-z0-9_]{2,40}$/, max: 40 }), name: s.text(1, 120), qid: s.string({ pattern: /^Q\d+$/, max: 20 }), membersListed: s.number({ int: true, min: 0 }), membersInData: s.number({ int: true, min: 0 }), membersWithStartDate: s.number({ int: true, min: 0 }),
    caveats: s.array(s.text(1, 300), { max: 10 }),
    premium: s.nullable(s.object({ series: s.array(optNum, { max: 400 }), lo95: s.array(optNum, { max: 400 }), hi95: s.array(optNum, { max: 400 }), membersUsed: s.array(s.number({ int: true, min: 0 }), { max: 400 }) })),
    accessions: s.array(s.object({ code: s.string({ min: 3, max: 3 }), name: s.text(1, 80), joined: s.date(), didTone: s.number(), lo95: s.number(), hi95: s.number(), insiderPartners: s.number({ int: true, min: 0 }), outsiderPartners: s.number({ int: true, min: 0 }), weeksBefore: s.number({ int: true, min: 0 }), weeksAfter: s.number({ int: true, min: 0 }) }), { max: 100 }),
  }), { max: 100 }),
}, (v, _p, _i, fail) => {
  const n = v.meta.windowEnds.length;
  for (const [i, o] of v.organizations.entries()) if (o.premium && (o.premium.series.length !== n || o.premium.lo95.length !== n || o.premium.hi95.length !== n)) fail(['organizations', i, 'premium'], 'arrays must have one entry per window');
});
export const SignalFile = s.object({
  meta: s.object({ generatedAtUtc: s.datetime(), model: s.text(1, 120), promptVersion: s.text(1, 40), method: s.text(1, 600), lastRun: s.any() }),
  signals: s.array(s.object({
    id: s.string({ pattern: /^[a-f0-9]{16}$/, max: 16 }), actor: s.string({ min: 3, max: 3 }), target: s.string({ min: 3, max: 3 }), type: s.string({ pattern: /^[a-z_]{3,60}$/, max: 60 }),
    date: s.nullable(s.date()), articleDate: s.nullable(s.date()), summary: s.text(20, 200), quote: s.text(30, 300), retrievedAtUtc: s.datetime(), model: s.text(1, 120), promptVersion: s.text(1, 40), retrievalMethod: s.opt(s.text(1, 60)),
    article: s.object({ url: s.string({ pattern: /^https?:\/\/[^\s]{4,}$/, max: 800 }), title: s.text(1, 300), domain: s.text(1, 120), textSha256: s.string({ min: 64, max: 64 }) }),
  }), { max: 3000 }),
});
const side = s.object({ n: s.array(s.number({ int: true, min: 0 }), { min: 4, max: 4 }), c: s.array(s.number({ int: true, min: 0 }), { min: 4, max: 4 }), m: s.number({ min: 0, max: 1 }) });
const calib = s.nullable(s.object({
  from: s.date(), weeks: s.number({ int: true, min: 1 }), transitions: s.number({ int: true, min: 1 }), observed: s.array(s.number({ min: 0, max: 1 }), { min: 4, max: 4 }),
  last: s.object({ state: s.number({ int: true, min: 0, max: 3 }), weekEnd: s.date() }), sideA: side, sideB: side, tone: s.number(),
}));
export const DyadFile = s.object({
  meta: s.object({ to: s.date(), recentWeeks: s.number({ int: true, min: 1 }), states: s.array(s.string({ min: 2, max: 2 }), { min: 4, max: 4 }), note: s.text(1, 500) }),
  pairs: s.array(s.object({ a: s.string({ min: 3, max: 3 }), b: s.string({ min: 3, max: 3 }), recent: calib, all: calib }), { min: 1, max: 3000 }),
}, (v, _p, _i, fail) => {
  for (const [i, pr] of v.pairs.entries()) for (const k of ['recent', 'all']) {
    const c = pr[k]; if (!c) continue;
    for (const sd of ['sideA', 'sideB']) c[sd].c.forEach((x, j) => { if (x > c[sd].n[j]) fail(['pairs', i, k, sd], 'cooperations cannot exceed observations'); });
  }
});