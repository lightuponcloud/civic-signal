// Billboard home page: one question, three numbers, one chart. Everything shown is computed from the live KPI file in the browser.
import { h } from '../dom.js';
import { liveOnce } from '../data.js';
import { lineChart, sparkline } from '../viz.js';
import { stateBox } from '../components.js';
import { lastFinite, previous, formatKpi, trendVerdict, grade, projectionSeries, describeNow, backtestLine } from '../../lib/kpis.js';

const HERO = [
  ['second_chances', 'Second chances', 'When two countries were both in conflict, this is how often the next week brought cooperation again.'],
  ['breaks_peace', 'Breaks the peace', 'When two countries were cooperating, this is how often one of them turned hostile the very next week.'],
  ['walk_the_talk', 'Walks the talk', 'Of all cooperative acts, this share were deeds (aid, trade, deals). The rest were words.'],
];
const CARD_KPIS = ['tone', 'second_chances', 'breaks_peace', 'walk_the_talk'];

function heroCard(kpi, label, line, block, q80) {
  const l = lastFinite(block.series);
  const prev = previous(block.series, 4);
  const v = prev ? trendVerdict(l.value - prev.value, q80, kpi.direction) : trendVerdict(NaN, q80, kpi.direction);
  return h('a', { class: 'stat-card', href: `#/trends?kpi=${kpi.id}` },
    h('span', { class: 'stat-label' }, label),
    h('span', { class: 'stat-num' }, formatKpi(kpi.id, l.value)),
    h('span', { class: 'stat-line' }, line),
    h('span', { class: `stat-delta tone-${v.tone}` }, h('span', { 'aria-hidden': 'true' }, `${v.glyph} `), prev ? `${v.label} than a year ago (${formatKpi(kpi.id, prev.value)})` : v.label),
    sparkline(block.series, { label: `${label}: trend over the last 12 years` }));
}

function reportCard(live) {
  const { kpis, meta } = live.kpis;
  const countries = live.kpis.countries.slice(0, 24);
  const defs = Object.fromEntries(kpis.map((k) => [k.id, k]));
  const all = Object.fromEntries(CARD_KPIS.map((id) => [id, live.kpis.countries.map((c) => lastFinite(c.kpis[id].series)?.value)]));
  const head = h('tr', null, h('th', { scope: 'col' }, 'Country'), CARD_KPIS.map((id) => h('th', { scope: 'col' }, defs[id].title)));
  const rows = countries.map((c) => h('tr', null,
    h('th', { scope: 'row' }, h('a', { href: `#/trends?country=${c.code}` }, c.name)),
    CARD_KPIS.map((id) => {
      const l = lastFinite(c.kpis[id].series);
      const g = l ? grade(all[id], l.value, defs[id].direction) : null;
      return h('td', { class: g ? `heat heat-${g}` : 'heat' }, formatKpi(id, l?.value), g ? h('span', { class: 'heat-word' }, ` ${g}`) : null);
    })));
  return h('div', { class: 'table-wrap', tabindex: '0' }, h('table', { class: 'report' },
    h('caption', null, `Report card: the 24 busiest countries, trailing 52 weeks to ${meta.windowEnds[meta.windowEnds.length - 1]}. "Strong", "mixed" and "weak" compare each country with the other ${live.kpis.countries.length - 1} we track (best third, middle, lowest third).`),
    h('thead', null, head), h('tbody', null, rows)));
}

export async function render() {
  let live;
  try { live = await liveOnce(); } catch (e) {
    return h('div', null, h('h1', { id: 'page-title', tabindex: '-1' }, 'Is the world learning to cooperate?'), stateBox('error', 'The live data could not be loaded.', e.message));
  }
  const { kpis, meta, world } = live.kpis;
  const byId = Object.fromEntries(kpis.map((k) => [k.id, k]));
  const end = meta.windowEnds[meta.windowEnds.length - 1];
  const feature = byId.second_chances;
  const wb = world.second_chances;
  const proj = projectionSeries(wb, end, meta.stepWeeks);
  const chart = lineChart({
    id: 'home-chart', title: 'Second chances between countries, 2014 to now, with a one-year projection',
    desc: `Share of conflict weeks that were followed by cooperation, for the whole world. Latest ${formatKpi('second_chances', lastFinite(wb.series).value)}. Shaded bands show where the model expects it to be within a year (80% and 95% ranges).`,
    obs: { dates: meta.windowEnds, values: wb.series, partial: meta.windowCoverage.map((c) => c !== null && c < 1) }, proj,
    yFmt: (v) => `${Math.round(v * 100)}%`, yLabel: 'cooperation again next week',
  });
  const gaps = meta.dataGaps.length ? `Data gaps (excluded, never filled in): ${meta.dataGaps.map((g) => `${g.from} to ${g.to}`).join('; ')}.` : 'No data gaps.';
  return h('div', { class: 'home' },
    h('section', { class: 'billboard', 'aria-labelledby': 'page-title' },
      h('p', { class: 'eyebrow' }, `CIVIC SIGNAL \u00B7 updated nightly \u00B7 data to ${meta.dataTo}`),
      h('h1', { id: 'page-title', class: 'bb-title', tabindex: '-1' }, 'Is the world learning to cooperate?'),
      h('p', { class: 'bb-sub' }, 'Every country scored the same way, from 13 years of news events. Free, sourced, no spin.'),
      h('div', { class: 'bb-stats' }, HERO.map(([id, label, line]) => heroCard(byId[id], label, line, world[id], byId[id].backtest?.['4']?.q80))),
      h('a', { class: 'bb-cta', href: '#/trends' }, 'See where each country stands')),
    h('section', { class: 'panel', 'aria-labelledby': 'h-where' },
      h('h2', { id: 'h-where' }, 'Where this is heading'),
      chart,
      h('p', { class: 'chart-note' }, describeNow(feature, wb, end)),
      h('p', { class: 'muted small' }, backtestLine(feature), ' Hollow dots mark windows with missing data. ', gaps),
      h('p', null, h('a', { href: '#/trends?kpi=second_chances' }, 'How is this measured, and how far can I trust it?'))),
    h('section', { class: 'panel', 'aria-labelledby': 'h-card' }, h('h2', { id: 'h-card' }, 'Report card by country'), reportCard(live)),
    h('section', { class: 'panel', 'aria-labelledby': 'h-how' },
      h('h2', { id: 'h-how' }, 'How it works'),
      h('ol', { class: 'steps' },
        h('li', null, h('strong', null, 'Read.'), ' Every night we collect the previous day\u2019s coded news events: who did what to whom.'),
        h('li', null, h('strong', null, 'Score.'), ' The same six measures for every country, defined in plain words before we look at results.'),
        h('li', null, h('strong', null, 'Test.'), ' Each projection is checked against what really happened in the past, and shown with its error range.'))),
    h('p', { class: 'muted small' }, 'These are machine-coded media events, not verdicts on intent or legitimacy. ', h('a', { href: '#/method' }, 'Method and limits'), ' \u00B7 ', h('a', { href: '#/accountability' }, 'Evidence library (demonstration records)')));
}
