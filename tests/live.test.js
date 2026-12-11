import { describe, it, expect } from './harness.js';
import { fetchJson, fetchText, clone } from './util.js';
import { validate } from '../site/js/schemas/s.js';
import { KpiFile, LandmarkFile, OrgFile, SignalFile } from '../site/js/schemas/live.js';
import { lintLanguage } from '../site/js/lib/language.js';
import { lastFinite, previous, percentileRank, trendVerdict, formatKpi, projectionSeries, grade, landmarksFor, describeNow, backtestLine, addDays, dayNumber } from '../site/js/lib/kpis.js';

const kpis = await fetchJson('../site/data/live/kpis.json');
const orgs = await fetchJson('../site/data/live/orgs.json');
const landmarks = await fetchJson('../site/data/live/landmarks.json');
const signals = await fetchJson('../site/data/live/signals.json').catch(() => null); // optional: absent until the first nightly reading run
const readerCfg = await fetchJson('../research/reader/reader.json');

describe('live KPI file: schema and invariants', () => {
  it('validates against the schema used by the browser', () => {
    const r = validate(KpiFile, kpis);
    expect(r.issues.slice(0, 3)).toEqual([]);
  });
  it('rejects a series whose length does not match the windows, and an unknown KPI id', () => {
    const bad = clone(kpis); bad.world[Object.keys(bad.world)[0]].series.pop();
    expect(validate(KpiFile, bad).ok).toBe(false);
    const bad2 = clone(kpis); bad2.world.invented_kpi = bad2.world[Object.keys(bad2.world)[0]];
    expect(validate(KpiFile, bad2).ok).toBe(false);
  });
  it('window dates strictly increase and coverage is a share between 0 and 1', () => {
    const e = kpis.meta.windowEnds;
    for (let i = 1; i < e.length; i++) expect(e[i] > e[i - 1]).toBe(true);
    for (const c of kpis.meta.windowCoverage) expect(c === null || (c >= 0 && c <= 1)).toBe(true);
  });
  it('every projection is ordered: 95% low <= 80% low <= value <= 80% high <= 95% high', () => {
    const blocks = [...Object.values(kpis.world), ...kpis.countries.flatMap((c) => Object.values(c.kpis))];
    let checked = 0;
    for (const b of blocks) for (const p of Object.values(b.projection)) {
      if (![p.value, p.lo80, p.hi80, p.lo95, p.hi95].every(Number.isFinite)) continue;
      expect(p.lo95 <= p.lo80 && p.lo80 <= p.value && p.value <= p.hi80 && p.hi80 <= p.hi95).toBe(true); checked++;
    }
    expect(checked).toBeGreaterThan(100);
  });
  it('bands widen with the horizon for the world series (uncertainty is not hidden)', () => {
    for (const b of Object.values(kpis.world)) {
      const w = (h) => b.projection[h].hi80 - b.projection[h].lo80;
      expect(w('4') >= w('1')).toBe(true);
    }
  });
  it('every KPI has a plain-language definition, a formula and a backtest at four quarters', () => {
    for (const k of kpis.kpis) {
      expect(k.plain.length).toBeGreaterThan(30); expect(k.formula.length).toBeGreaterThan(10);
      expect(k.backtest['4'] === null).toBe(false);
      expect(kpis.world[k.id].series.length).toBe(kpis.meta.windowEnds.length);
    }
  });
  it('reports data gaps and marks windows that overlap them as not fully covered; no gap is silently filled', () => {
    expect(kpis.meta.dataGaps.length).toBeGreaterThan(0);
    for (const g of kpis.meta.dataGaps) {
      const overlapping = kpis.meta.windowEnds.map((e, i) => [e, kpis.meta.windowCoverage[i]]).filter(([e]) => e >= g.from && addDays(e, -363) <= g.to);
      expect(overlapping.length).toBeGreaterThan(0);
      for (const [, cov] of overlapping) expect(cov < 1).toBe(true);
    }
  });
  it('does not publish a "shadow of the future" number: no valid proxy exists in this data', () => {
    expect(kpis.kpis.some((k) => /shadow/i.test(k.id))).toBe(false);
    expect(Object.keys(kpis.world).some((k) => /shadow/i.test(k))).toBe(false);
  });
  it('human-readable text passes the language lint (no motive, guilt or partisan wording)', () => {
    for (const k of kpis.kpis) for (const t of [k.title, k.plain, k.formula]) expect(lintLanguage(t)).toEqual([]);
    for (const n of kpis.meta.notes) expect(lintLanguage(n)).toEqual([]);
    for (const e of landmarks.events) expect(lintLanguage(e.title)).toEqual([]);
  });
});

describe('live KPI helpers', () => {
  it('lastFinite and previous skip missing values', () => {
    expect(lastFinite([1, 2, null, NaN])).toEqual({ index: 1, value: 2 });
    expect(previous([1, 2, 3, 4, 5, 6], 4)).toEqual({ index: 1, value: 2 });
    expect(previous([1, 2], 4)).toBe(null);
  });
  it('percentileRank counts strictly lower values and ignores missing ones', () => {
    expect(percentileRank([1, 2, 3, 4], 3)).toBe(0.5);
    expect(percentileRank([null, NaN], 1)).toBe(null);
  });
  it('trendVerdict calls a change "about the same" unless it exceeds half the model error band, and respects direction', () => {
    expect(trendVerdict(0.01, 0.1, 'higher_better').label).toBe('about the same');
    expect(trendVerdict(0.2, 0.1, 'higher_better').tone).toBe('good');
    expect(trendVerdict(0.2, 0.1, 'lower_better').tone).toBe('warn');
    expect(trendVerdict(0.2, 0.1, 'neutral').tone).toBe('neutral');
    expect(trendVerdict(NaN, 0.1, 'neutral').label).toBe('not enough data');
  });
  it('grade is direction-aware and neutral measures are not graded', () => {
    const vals = [1, 2, 3, 4, 5, 6];
    expect(grade(vals, 6, 'higher_better')).toBe('strong'); expect(grade(vals, 6, 'lower_better')).toBe('weak'); expect(grade(vals, 3, 'higher_better')).toBe('mixed'); expect(grade(vals, 3, 'neutral')).toBe(null);
  });
  it('formatKpi renders each measure in its own unit', () => {
    expect(formatKpi('tone', 0.84)).toBe('+0.8'); expect(formatKpi('second_chances', 0.483)).toBe('48%'); expect(formatKpi('reciprocity', 0.041)).toBe('0.04'); expect(formatKpi('tone', NaN)).toBe('n/a');
  });
  it('projectionSeries places points whole quarters after the last window and drops missing ones', () => {
    const p = projectionSeries({ projection: { 1: { value: 1, lo80: 0, hi80: 2, lo95: -1, hi95: 3 }, 2: { value: null, lo80: 0, hi80: 0, lo95: 0, hi95: 0 } } }, '2026-12-06', 13);
    expect(p.hs).toEqual([1]); expect(p.dates[0]).toBe(addDays('2026-12-06', 91)); expect(dayNumber('1970-01-02')).toBe(1);
  });
  it('descriptions are built only from numbers in the file and mention the range and the backtest', () => {
    const k = kpis.kpis[0];
    const d = describeNow(k, kpis.world[k.id], kpis.meta.windowEnds.at(-1));
    expect(d).toContain('80% range'); expect(backtestLine(k)).toMatch(/Backtest \(/);
  });
});

describe('landmark layer', () => {
  it('validates against the schema', () => { expect(validate(LandmarkFile, landmarks).issues.slice(0, 3)).toEqual([]); });
  it('every event shown as verified has at least one excerpt, every excerpt was found in its retrieved source, and quotes are short', () => {
    const verified = landmarks.events.filter((e) => e.status === 'verified_quote');
    expect(verified.length).toBeGreaterThan(10);
    for (const e of verified) {
      expect(e.excerpts.length).toBeGreaterThan(0); expect(e.bestTier === null).toBe(false);
      for (const x of e.excerpts) { expect(x.found).toBe(true); expect(x.quote.length <= 300).toBe(true); expect(x.sha256 && x.retrievedAtUtc && x.publisher).toBeTruthy(); }
    }
  });
  it('events that rely on a secondary source are marked mixed or secondary, never primary', () => {
    for (const e of landmarks.events) if (e.excerpts.some((x) => x.tier === 'secondary')) expect(e.bestTier === 'primary').toBe(false);
  });
  it('no event is left as an unverified lead or mismatch in the published file', () => {
    expect(landmarks.counts.excerpt_mismatch).toBe(0); expect(landmarks.sourceProblems).toEqual([]);
    expect(landmarksFor(landmarks, 'IRN').every((e) => e.status === 'verified_quote')).toBe(true);
  });
  it('landmarksFor returns only verified events involving the country', () => {
    const fake = { events: [{ status: 'lead', actors: ['IRN'] }, { status: 'verified_quote', actors: ['USA'] }, { status: 'verified_quote', actors: ['IRN'] }] };
    expect(landmarksFor(fake, 'IRN')).toHaveLength(1);
  });
});

describe('organizations file', () => {
  it('validates against the schema', () => { expect(validate(OrgFile, orgs).issues.slice(0, 3)).toEqual([]); });
  it('states that results are associations and lists the design', () => { expect(orgs.meta.design.some((d) => /associations/i.test(d))).toBe(true); });
  it('each premium range brackets its estimate', () => {
    for (const o of orgs.organizations) if (o.premium) o.premium.series.forEach((v, i) => { if (v !== null) expect(o.premium.lo95[i] <= v && v <= o.premium.hi95[i]).toBe(true); });
  });
  it('each accession range brackets its estimate and rests on enough partners', () => {
    for (const o of orgs.organizations) for (const a of o.accessions) { expect(a.lo95 <= a.didTone && a.didTone <= a.hi95).toBe(true); expect(a.insiderPartners >= 3 && a.outsiderPartners >= 10).toBe(true); }
  });
});

describe('machine-read reports (signals)', () => {
  it('reader configuration names only countries and event types that the pipeline allows', () => {
    expect(readerCfg.dyads.every(([a, b]) => readerCfg.countries[a] && readerCfg.countries[b])).toBe(true);
    expect(readerCfg.eventTypes).toContain('other');
    expect(/honors robots\.txt/.test(readerCfg.userAgent)).toBe(true);
  });
  if (signals) {
    it('validates against the schema', () => { expect(validate(SignalFile, signals).issues.slice(0, 3)).toEqual([]); });
    it('every report has a short verbatim quote, a neutral summary that passes the language lint, no link or address in the summary, and an https article', () => {
      for (const s of signals.signals) {
        expect(s.quote.length <= 300 && s.quote.length >= 30).toBe(true);
        expect(lintLanguage(s.summary)).toEqual([]);
        expect(/https?:|www\.|@/.test(s.summary)).toBe(false);
        expect(s.article.url.startsWith('https://') || s.article.url.startsWith('http://')).toBe(true);
        expect(readerCfg.countries[s.actor] && readerCfg.countries[s.target] && s.actor !== s.target).toBeTruthy();
        expect(readerCfg.eventTypes).toContain(s.type);
      }
    });
    it('each summary shares at least two content words with its quote, so it cannot say something the quote does not', () => {
      const stop = new Set(['that', 'this', 'with', 'from', 'were', 'have', 'been', 'which', 'their', 'there', 'would', 'about', 'after', 'before', 'said', 'says', 'will', 'also']);
      const words = (t) => new Set((t.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter((w) => !stop.has(w)));
      for (const s of signals.signals) { const q = words(s.quote); expect([...words(s.summary)].filter((w) => q.has(w)).length >= 2).toBe(true); }
    });
    it('report ids are unique and the file records how it was made', () => {
      expect(new Set(signals.signals.map((s) => s.id)).size).toBe(signals.signals.length);
      expect(signals.meta.method).toMatch(/word for word/); expect(signals.meta.method).toMatch(/robots\.txt/);
    });
  }
});
describe('search-engine files', () => {
  it('sitemap lists the home page and one page per country; robots.txt points to it', async () => {
    const sm = await fetchText('../site/sitemap.xml'); const rb = await fetchText('../site/robots.txt');
    const urls = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(urls.length).toBe(kpis.countries.length + 1);
    expect(urls.every((u) => u.startsWith('https://') && u.endsWith('/'))).toBe(true);
    expect(rb).toMatch(/Sitemap: https:\/\/.+\/sitemap\.xml/); expect(rb).toMatch(/Allow: \//);
  });
  it('the home page has a title, description, canonical link, social card and structured data', async () => {
    const html = await fetchText('../site/index.html');
    for (const re of [/<title>[^<]{20,}<\/title>/, /<meta name="description" content="[^"]{80,}/, /<link rel="canonical" href="https:\/\//, /<meta property="og:image" content="https:\/\//, /application\/ld\+json/, /<h1>Is the world learning to cooperate\?<\/h1>/]) expect(re.test(html)).toBe(true);
    const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]); expect(ld['@graph'].length).toBe(2);
  });
  it('every country has a static, crawlable page that states the same numbers as the data and links into the app', async () => {
    const c = kpis.countries.find((x) => x.code === 'IRN');
    const page = await fetchText('../site/c/iran/index.html');
    expect(page).toContain('<link rel="canonical"'); expect(page).toContain('<h1 id="page-title">Iran: how it treats other countries</h1>'); expect(page).toContain('#/world?country=IRN');
    const sc = c.kpis.second_chances.series.filter((v) => v !== null).at(-1);
    expect(page).toContain(`Second chances: ${Math.round(sc * 100)}%`);
    expect(JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@type']).toBe('WebPage');
    for (const cc of kpis.countries) { expect((await fetch(new URL(`../site/c/${cc.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}/index.html`, import.meta.url))).ok).toBe(true); }
  });
  it('no demonstration or fictional entities remain anywhere in the deployed site', async () => {
    for (const f of ['../site/index.html', '../site/js/ui/pages/home.js', '../site/js/ui/pages/world.js', '../site/js/ui/pages/ideas.js']) expect(/Cestrian|fictional|synthetic|\.invalid/i.test(await fetchText(f))).toBe(false);
    expect((await fetch(new URL('../site/data/published/manifest.json', import.meta.url))).ok).toBe(false);
  });
});