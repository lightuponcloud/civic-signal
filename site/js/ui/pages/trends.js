// Graph 1: how countries behave, with a backtested one-year projection and the evidence behind each chart.
import { h, table } from '../dom.js';
import { liveOnce } from '../data.js';
import { lineChart } from '../viz.js';
import { stateBox } from '../components.js';
import { lastFinite, previous, formatKpi, trendVerdict, grade, projectionSeries, describeNow, backtestLine, landmarksFor, dayNumber } from '../../lib/kpis.js';

const DIRECTION_TEXT = { higher_better: 'Higher is better.', lower_better: 'Lower is better.', neutral: 'Neither higher nor lower is "good" by itself: it describes style, not quality.' };

function sourceHref(ex) {
  if (ex.permalink) return ex.permalink;
  if (ex.archiveSnapshot && ex.sourceUrl?.startsWith('http')) return `https://web.archive.org/web/${ex.archiveSnapshot}/${ex.sourceUrl}`;
  if (ex.sourceUrl?.startsWith('http')) return ex.sourceUrl;
  if (ex.sourceUrl && /^S\//.test(ex.sourceUrl)) return `https://undocs.org/${ex.sourceUrl}`;
  return null;
}

function evidenceRow(ev, n) {
  return h('li', { class: 'ev' },
    h('p', null, h('strong', null, `${n}. ${ev.date}${ev.dateEnd ? ' to ' + ev.dateEnd : ''}`), ` ${ev.title}`),
    h('details', null, h('summary', null, `Source text (${ev.bestTier} source${ev.excerpts.length > 1 ? 's' : ''})`),
      ev.excerpts.map((e) => h('blockquote', null, h('p', null, `\u201C${e.quote}\u201D`),
        h('footer', { class: 'small' }, `${e.publisher}, ${e.title}${e.publishedAt ? ', ' + e.publishedAt : ''}. Retrieved ${e.retrievedAtUtc?.slice(0, 10)} by ${e.retrievalMethod?.replace(/_/g, ' ')}${e.archiveSnapshot ? ` (archived copy ${e.archiveSnapshot})` : ''}. `,
          sourceHref(e) ? h('a', { href: sourceHref(e), target: '_blank', rel: 'noopener noreferrer' }, 'open source') : null)))));
}


function reportRow(sig, names) {
  const when = sig.date ?? sig.articleDate ?? `read ${sig.retrievedAtUtc.slice(0, 10)}`;
  return h('li', { class: 'ev' },
    h('p', null, h('strong', null, when), ' ', sig.summary, ' ', h('span', { class: 'muted small' }, `${names[sig.actor] ?? sig.actor} \u2192 ${names[sig.target] ?? sig.target}`)),
    h('details', null, h('summary', null, `Source sentence (${sig.article.domain})`),
      h('blockquote', null, h('p', null, `\u201C${sig.quote}\u201D`),
        h('footer', { class: 'small' }, `${sig.article.title}. Read ${sig.retrievedAtUtc.slice(0, 10)} by ${sig.model}; the sentence was found word for word in the page. `,
          h('a', { href: sig.article.url, target: '_blank', rel: 'noopener noreferrer' }, 'open article')))));
}
export async function render(_store, params = {}) {
  let live;
  try { live = await liveOnce(); } catch (e) {
    return h('div', null, h('h1', { id: 'page-title', tabindex: '-1' }, 'World behaviour'), stateBox('error', 'The live data could not be loaded.', e.message));
  }
  const { kpis, meta, world, countries } = live.kpis;
  const kpi = kpis.find((k) => k.id === params.kpi) ?? kpis.find((k) => k.id === 'second_chances') ?? kpis[0];
  const country = countries.find((c) => c.code === params.country) ?? null;
  const block = country ? country.kpis[kpi.id] : world[kpi.id];
  const who = country ? country.name : 'The whole world';
  const end = meta.windowEnds[meta.windowEnds.length - 1];
  const go = (k, c) => { location.hash = `#/trends?kpi=${k}${c ? `&country=${c}` : ''}`; };

  const nav = h('nav', { class: 'tabs', 'aria-label': 'Measures' }, h('ul', null, kpis.map((k) => h('li', null,
    h('a', { href: `#/trends?kpi=${k.id}${country ? `&country=${country.code}` : ''}`, 'aria-current': k.id === kpi.id ? 'page' : false }, k.title)))));
  const select = h('div', { class: 'field' }, h('label', { for: 'country-pick' }, 'Country'),
    h('select', { id: 'country-pick', onchange: (e) => go(kpi.id, e.target.value) },
      h('option', { value: '', selected: !country }, 'World (all countries together)'),
      [...countries].sort((a, b) => a.name.localeCompare(b.name)).map((c) => h('option', { value: c.code, selected: country?.code === c.code }, c.name))));

  const events = country ? landmarksFor(live.landmarks, country.code).filter((e) => dayNumber(e.date) >= dayNumber(meta.windowEnds[0])).sort((a, b) => a.date.localeCompare(b.date)) : [];
  const proj = projectionSeries(block, end, meta.stepWeeks);
  const chart = lineChart({
    id: 'trend-chart', title: `${kpi.title}: ${who}`,
    desc: `${describeNow(kpi, block, end)} Hollow dots mark windows with missing data. Numbered ticks mark documented events listed below the chart.`,
    obs: { dates: meta.windowEnds, values: block.series, partial: meta.windowCoverage.map((c) => c !== null && c < 1) }, proj,
    markers: events.map((e, i) => ({ date: e.date, n: i + 1 })), yFmt: (v) => formatKpi(kpi.id, v), yLabel: kpi.title,
  });

  const nameOf = Object.fromEntries(countries.map((c) => [c.code, c.name]));
  const reports = (live.signals ?? []).filter((x) => !country || x.actor === country.code || x.target === country.code).slice(0, country ? 8 : 6);
  const l = lastFinite(block.series);
  const prev = previous(block.series, 4);
  const q80 = kpi.backtest?.['4']?.q80;
  const verdict = trendVerdict(prev && l ? l.value - prev.value : NaN, q80, kpi.direction);
  const peers = countries.map((c) => lastFinite(c.kpis[kpi.id].series)?.value);
  const g = country && l ? grade(peers, l.value, kpi.direction) : null;

  const btRows = Object.entries(kpi.backtest).filter(([, b]) => b).map(([hh, b]) => [`${hh} quarter${hh === '1' ? '' : 's'}`, b.model === 'persistence' ? 'no change' : 'pull toward own average', `${Math.round(b.skillVsPersistence * 100)}%`, `\u00B1${b.q80.toFixed(3)}`, `\u00B1${b.q95.toFixed(3)}`, b.cases.toLocaleString('en')]);
  const dataRows = meta.windowEnds.map((d, i) => [d, formatKpi(kpi.id, block.series[i]), meta.windowCoverage[i] === null ? 'n/a' : `${Math.round(meta.windowCoverage[i] * 100)}%`]);

  return h('div', { class: 'trends' },
    h('header', { class: 'page-head' }, h('h1', { id: 'page-title', tabindex: '-1' }, 'How countries behave'),
      h('p', { class: 'lead' }, 'Six plain measures, the same for every country, with a one-year projection that has been tested against the past.')),
    nav,
    h('div', { class: 'filters' }, select),
    h('section', { class: 'panel', 'aria-labelledby': 'k-title' },
      h('h2', { id: 'k-title' }, `${kpi.title}: ${who}`),
      h('p', { class: 'lead' }, kpi.plain),
      chart,
      h('p', { class: 'chart-note' }, describeNow(kpi, block, end)),
      h('p', null, h('span', { class: `chip chip-${verdict.tone === 'good' ? 'good' : verdict.tone === 'warn' ? 'warn' : 'neutral'}` }, h('span', { 'aria-hidden': 'true' }, `${verdict.glyph} `), `${verdict.label} than a year ago`),
        g ? [' ', h('span', { class: `chip chip-grade-${g}` }, `${g} compared with other countries`)] : null, ' ', h('span', { class: 'muted small' }, DIRECTION_TEXT[kpi.direction])),
      h('p', { class: 'muted small' }, backtestLine(kpi))),
    reports.length ? h('section', { class: 'panel', 'aria-labelledby': 'rep-title' }, h('h2', { id: 'rep-title' }, country ? `Recent reports involving ${country.name}` : 'Recent reports from the news'),
      h('p', { class: 'muted small' }, 'Found by a language model (a local one overnight, or Gemini queried by a maintainer for a date range) and then checked by code: each sentence below must appear word for word in the page it comes from. A model summarised it; no person reviewed it. Reports show what outlets or officials said happened and are not verdicts.'),
      h('ul', { class: 'evlist' }, reports.map((x) => reportRow(x, nameOf)))) : null,    events.length ? h('section', { class: 'panel', 'aria-labelledby': 'ev-title' }, h('h2', { id: 'ev-title' }, `Documented events involving ${who}`),
      h('p', { class: 'muted small' }, 'Each event below is checked automatically: the quoted sentence must appear word for word in the retrieved document. Events are shown for context only; the measures above do not use them.'),
      h('ol', { class: 'evlist' }, events.map((e, i) => evidenceRow(e, i + 1)))) : null,
    h('section', { class: 'panel', 'aria-labelledby': 'trust-title' }, h('h2', { id: 'trust-title' }, 'Why trust this, and why not?'),
      h('dl', { class: 'kv' }, h('dt', null, 'In one line'), h('dd', null, kpi.formula),
        h('dt', null, 'Window'), h('dd', null, `Trailing ${meta.windowWeeks} weeks, recomputed every ${meta.stepWeeks} weeks, from ${meta.dataFrom} to ${meta.dataTo}.`),
        h('dt', null, 'Source'), h('dd', null, meta.source),
        h('dt', null, 'Data gaps'), h('dd', null, meta.dataGaps.length ? meta.dataGaps.map((x) => `${x.from} to ${x.to}`).join('; ') + ' (excluded from every statistic, never filled in)' : 'none')),
      table('Backtest of the one-to-four-quarter projections (past forecasts scored against what happened)', ['Horizon', 'Model used', 'Error vs "no change"', '80% band', '95% band', 'Past forecasts'], btRows),
      h('ul', null, h('li', null, 'The bands are the model\u2019s own past errors, not a promise: real events (wars, treaties) can move a measure outside them.'),
        h('li', null, 'GDELT codes news automatically. Counts and tone reflect media attention as well as behaviour, and the coding makes mistakes.'),
        h('li', null, 'These measures describe what countries did, not why. They say nothing about intent or about whether an action was justified.')),
      h('details', null, h('summary', null, 'Show the numbers behind the chart'), table(`${kpi.title}, ${who}`, ['Window ends', 'Value', 'Weeks with data'], dataRows))),
    h('section', { class: 'panel callout-coverage', 'aria-labelledby': 'sh-title' }, h('h2', { id: 'sh-title' }, 'Shadow of the future: not measured yet'),
      h('p', null, 'How far ahead countries have committed themselves (treaties in force, review dates, scheduled talks) cannot be read from event counts. We tested a proxy and it pointed the wrong way, so we do not show it. It needs treaty and institution data, which we are adding.')));
}
