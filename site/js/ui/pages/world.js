// World behaviour: pick a measure and a country, read the chart, click any dot for the explanation, compare every country.
import { h, table } from '../dom.js';
import { liveOnce } from '../data.js';
import { lineChart } from '../viz.js';
import { stateBox } from '../components.js';
import { openPopup } from '../popup.js';
import { lastFinite, previous, formatKpi, trendVerdict, grade, percentileRank, projectionSeries, describeNow, backtestLine, landmarksFor, dayNumber, addDays } from '../../lib/kpis.js';

const DIRECTION_TEXT = { higher_better: 'Higher is better.', lower_better: 'Lower is better.', neutral: 'Neither higher nor lower is "good" by itself: it describes style, not quality.' };
const pct = (v) => `${Math.round(v * 100)}%`;
const MEANING = {
  tone: (v, who) => `On average, what ${who} did and said toward other countries scored ${formatKpi('tone', v)} on a scale from -10 (hostile) to +10 (friendly).`,
  second_chances: (v, who, w) => `In ${pct(v)} of the weeks when ${w ? 'two countries were' : `${who} and a partner were`} both in conflict, ${w ? 'cooperation followed' : `${who} was cooperating again`} the next week.`,
  breaks_peace: (v, who, w) => `In ${pct(v)} of the weeks when ${w ? 'two countries were' : `${who} and a partner were`} both cooperating, ${w ? 'one of them turned' : `${who} turned`} hostile the next week.`,
  walk_the_talk: (v, who, w) => `Of the cooperative things ${w ? 'countries' : who} did, ${pct(v)} were deeds (aid, trade, deals, joint operations). The rest were words: statements, appeals, meetings.`,
  reciprocity: (v, who) => `When a partner became one point friendlier, ${who} became about ${v.toFixed(2)} points friendlier the following week, on top of simply carrying on as before.`,
  steadiness: (v, who) => `After a week that was one point friendlier than usual, ${who}'s next week averaged ${v.toFixed(2)} points friendlier than usual. Higher means more carried over, so more predictable.`,
};
const sortState = { by: null, dir: -1 };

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
          h('a', { href: sig.article.url, target: '_blank', rel: 'noopener noreferrer' }, 'open page')))));
}

// The explanation shown when a dot is clicked.
function explain({ kind, index }, ctx) {
  const { kpi, block, meta, who, country, countries, live, opener } = ctx;
  const end = meta.windowEnds[index] ?? null;
  const w = !country;
  if (kind === 'proj') {
    const hz = ctx.proj.hs[index];
    const p = block.projection[hz];
    const b = kpi.backtest?.[hz];
    openPopup({ title: `${kpi.title}: projection`, sub: `${hz} quarter${hz > 1 ? 's' : ''} after ${meta.windowEnds.at(-1)} \u00B7 ${who}`, opener, children: [
      h('div', { class: 'pop-num' }, formatKpi(kpi.id, p.value)),
      h('p', null, `The model expects about ${formatKpi(kpi.id, p.value)}. There is an 80% chance, judged by its own past errors, that it lands between ${formatKpi(kpi.id, p.lo80)} and ${formatKpi(kpi.id, p.hi80)}, and a 95% chance between ${formatKpi(kpi.id, p.lo95)} and ${formatKpi(kpi.id, p.hi95)}.`),
      h('p', null, b ? `How it works: ${b.model === 'persistence' ? 'it assumes nothing changes' : 'it pulls each value part of the way back toward its own long-run average'}. ${backtestLine(kpi, String(hz))}` : 'No backtest is available for this horizon.'),
      h('p', { class: 'muted small' }, 'This is a statistical projection from past behavior, not a prediction of any particular event. Wars, treaties and elections can move any measure outside the range.')] });
    return;
  }
  const v = block.series[index];
  const start = addDays(end, -363);
  const prevV = block.series[index - 4];
  const verdict = Number.isFinite(prevV) ? trendVerdict(v - prevV, kpi.backtest?.['4']?.q80, kpi.direction) : null;
  const cov = meta.windowCoverage[index];
  const rank = country ? percentileRank(countries.map((c) => c.kpis[kpi.id].series[index]), v) : null;
  const lm = country ? landmarksFor(live.landmarks, country.code).filter((e) => e.date >= start && e.date <= end) : [];
  const reps = (live.signals ?? []).filter((s) => (!country || s.actor === country.code || s.target === country.code) && ((s.date ?? s.articleDate ?? '') >= start) && ((s.date ?? s.articleDate ?? '') <= end)).slice(0, 4);
  openPopup({ title: `${kpi.title}: ${who}`, sub: `52 weeks ending ${end}`, opener, children: [
    h('div', { class: 'pop-num' }, formatKpi(kpi.id, v)),
    h('p', null, MEANING[kpi.id](v, who, w)),
    verdict ? h('p', null, h('span', { class: `tone-${verdict.tone}` }, `${verdict.glyph} ${verdict.label === 'about the same' ? 'About the same as' : verdict.label === 'higher' ? 'Higher than' : 'Lower than'} a year earlier`), ` (${formatKpi(kpi.id, prevV)}). Changes smaller than the model\u2019s typical one-year error are called "about the same".`) : null,
    rank !== null && kpi.direction !== 'neutral' ? h('p', null, `Among ${countries.length} countries this was ${kpi.direction === 'lower_better' ? 'lower' : 'higher'} than ${pct(kpi.direction === 'lower_better' ? 1 - rank : rank)} of them in the same window.`) : null,
    cov !== null && cov < 1 ? h('p', { class: 'tone-warn' }, `\u26A0 ${Math.round((1 - cov) * 52)} of these 52 weeks have no data (the news-event feed had an outage). They are left out, not filled in, so treat this point with extra care.`) : null,
    lm.length ? h('div', null, h('p', null, h('strong', null, 'Documented events in this window')), h('ul', null, lm.map((e) => h('li', null, `${e.date}: ${e.title}`)))) : null,
    reps.length ? h('div', null, h('p', null, h('strong', null, 'Recent reports in this window')), h('ul', null, reps.map((s) => h('li', null, `${s.date ?? s.articleDate}: ${s.summary}`)))) : null,
    h('p', { class: 'muted small' }, `Definition: ${kpi.formula}.`)] });
}

function leaderboard(live, kpiId, country) {
  const { kpis, countries, meta } = live.kpis;
  const defs = Object.fromEntries(kpis.map((k) => [k.id, k]));
  const ids = kpis.map((k) => k.id);
  const last = (c, id) => lastFinite(c.kpis[id].series)?.value;
  const all = Object.fromEntries(ids.map((id) => [id, countries.map((c) => last(c, id))]));
  const body = h('tbody');
  const draw = () => {
    const by = sortState.by ?? kpiId;
    const dir = sortState.by ? sortState.dir : (defs[kpiId].direction === 'lower_better' ? 1 : -1);
    const rows = [...countries].sort((a, b) => ((last(a, by) ?? -Infinity) - (last(b, by) ?? -Infinity)) * dir);
    body.replaceChildren(...rows.map((c) => h('tr', { class: c.code === country?.code ? 'row-on' : null },
      h('th', { scope: 'row' }, h('a', { href: `#/world?kpi=${kpiId}&country=${c.code}` }, c.name)),
      ids.map((id) => { const v = last(c, id); const g = grade(all[id], v, defs[id].direction); return h('td', { class: g ? `heat heat-${g}` : 'heat' }, formatKpi(id, v), g ? h('span', { class: 'heat-word' }, ` ${g}`) : null); }))));
  };
  const head = h('tr', null, h('th', { scope: 'col' }, 'Country'), ids.map((id) => h('th', { scope: 'col' }, h('button', { class: 'sortbtn', type: 'button', 'aria-label': `Sort by ${defs[id].title}`, onclick: () => { sortState.dir = sortState.by === id ? -sortState.dir : -1; sortState.by = id; draw(); } }, defs[id].title, ' \u21C5'))));
  draw();
  return h('div', { class: 'table-wrap', tabindex: '0' }, h('table', { class: 'report' },
    h('caption', null, `Every country, trailing 52 weeks to ${meta.windowEnds.at(-1)}. Click a heading to sort. "Strong", "mixed" and "weak" compare a country with the others on the same measure (best third, middle, lowest third); style measures (tit-for-tat reflex, steadiness) are not graded.`),
    h('thead', null, head), body));
}

export async function render(_s, params = {}) {
  let live;
  try { live = await liveOnce(); } catch (e) {
    return h('div', null, h('h1', { id: 'page-title', tabindex: '-1' }, 'World behaviour'), stateBox('error', 'The data could not be loaded.', e.message));
  }
  const { kpis, meta, world, countries } = live.kpis;
  const kpi = kpis.find((k) => k.id === params.kpi) ?? kpis.find((k) => k.id === 'second_chances') ?? kpis[0];
  const country = countries.find((c) => c.code === params.country) ?? null;
  const block = country ? country.kpis[kpi.id] : world[kpi.id];
  const who = country ? country.name : 'the world';
  const whoTitle = country ? country.name : 'The whole world';
  const end = meta.windowEnds.at(-1);
  const href = (k, c) => `#/world?kpi=${k}${c ? `&country=${c}` : ''}`;
  const nav = h('nav', { class: 'tabs', 'aria-label': 'Measures' }, h('ul', null, kpis.map((k) => h('li', null, h('a', { href: href(k.id, country?.code), 'aria-current': k.id === kpi.id ? 'page' : false }, k.title)))));
  const select = h('div', { class: 'field' }, h('label', { for: 'country-pick' }, 'Country'),
    h('select', { id: 'country-pick', onchange: (e) => { location.hash = href(kpi.id, e.target.value); } },
      h('option', { value: '', selected: !country }, 'World (all countries together)'),
      [...countries].sort((a, b) => a.name.localeCompare(b.name)).map((c) => h('option', { value: c.code, selected: country?.code === c.code }, c.name))));
  const events = country ? landmarksFor(live.landmarks, country.code).filter((e) => dayNumber(e.date) >= dayNumber(meta.windowEnds[0])).sort((a, b) => a.date.localeCompare(b.date)) : [];
  const proj = projectionSeries(block, end, meta.stepWeeks);
  const nameOf = Object.fromEntries(countries.map((c) => [c.code, c.name]));
  const reports = (live.signals ?? []).filter((x) => !country || x.actor === country.code || x.target === country.code).slice(0, country ? 8 : 6);
  const ctx = { kpi, block, meta, who: whoTitle === 'The whole world' ? 'the world' : who, country, countries, live, proj };
  const chart = lineChart({
    id: 'trend-chart', title: `${kpi.title}: ${whoTitle}`,
    desc: `${describeNow(kpi, block, end)} Each dot is a 52-week window; press Enter on a dot to open its explanation. Numbered ticks mark documented events listed below the chart.`,
    obs: { dates: meta.windowEnds, values: block.series, partial: meta.windowCoverage.map((c) => c !== null && c < 1) }, proj,
    markers: events.map((e, i) => ({ date: e.date, n: i + 1 })), yFmt: (v) => formatKpi(kpi.id, v), yLabel: kpi.title,
    onSelect: (sel, opener) => explain(sel, { ...ctx, opener }),
  });
  const l = lastFinite(block.series), prev = previous(block.series, 4);
  const verdict = trendVerdict(prev && l ? l.value - prev.value : NaN, kpi.backtest?.['4']?.q80, kpi.direction);
  const g = country && l ? grade(countries.map((c) => lastFinite(c.kpis[kpi.id].series)?.value), l.value, kpi.direction) : null;
  const btRows = Object.entries(kpi.backtest).filter(([, b]) => b).map(([hh, b]) => [`${hh} quarter${hh === '1' ? '' : 's'}`, b.model === 'persistence' ? 'no change' : 'pull toward own average', `${Math.round(b.skillVsPersistence * 100)}%`, `\u00B1${b.q80.toFixed(3)}`, `\u00B1${b.q95.toFixed(3)}`, b.cases.toLocaleString('en')]);
  const dataRows = meta.windowEnds.map((d, i) => [d, formatKpi(kpi.id, block.series[i]), meta.windowCoverage[i] === null ? 'n/a' : `${Math.round(meta.windowCoverage[i] * 100)}%`]);
  return h('div', { class: 'world' },
    h('header', { class: 'page-head' }, h('h1', { id: 'page-title', tabindex: '-1' }, 'How countries behave'),
      h('p', { class: 'lead' }, 'Pick a measure and a country. Every dot opens a plain-language explanation; the dashed line is a one-year projection that has been tested against the past.')),
    nav, h('div', { class: 'filters' }, select),
    h('section', { class: 'panel', 'aria-labelledby': 'k-title' },
      h('h2', { id: 'k-title' }, `${kpi.title}: ${whoTitle}`), h('p', { class: 'lead' }, kpi.plain), chart,
      h('p', { class: 'chart-hint' }, 'Click or tap a dot for its explanation \u00B7 keyboard: focus the chart, arrow keys to move, Enter to open'),
      h('p', { class: 'chart-note' }, describeNow(kpi, block, end)),
      h('p', null, h('span', { class: `chip chip-${verdict.tone === 'good' ? 'good' : verdict.tone === 'warn' ? 'warn' : 'neutral'}` }, h('span', { 'aria-hidden': 'true' }, `${verdict.glyph} `), verdict.label === 'about the same' ? 'about the same as a year ago' : `${verdict.label} than a year ago`),
        g ? [' ', h('span', { class: `chip chip-grade-${g}` }, `${g} compared with other countries`)] : null, ' ', h('span', { class: 'muted small' }, DIRECTION_TEXT[kpi.direction])),
      h('p', { class: 'muted small' }, backtestLine(kpi))),
    h('section', { class: 'panel', 'aria-labelledby': 'cmp-title' }, h('h2', { id: 'cmp-title' }, 'Compare all countries'), leaderboard(live, kpi.id, country)),
    reports.length ? h('section', { class: 'panel', 'aria-labelledby': 'rep-title' }, h('h2', { id: 'rep-title' }, country ? `Recent reports involving ${country.name}` : 'Recent reports from the news'),
      h('p', { class: 'muted small' }, 'Found by a language model (a local one overnight, or Gemini queried by a maintainer for a date range) and then checked by code: each sentence below must appear word for word in the page it comes from. A model summarised it; no person reviewed it. Reports show what outlets or officials said happened and are not verdicts.'),
      h('ul', { class: 'evlist' }, reports.map((x) => reportRow(x, nameOf)))) : null,
    events.length ? h('section', { class: 'panel', 'aria-labelledby': 'ev-title' }, h('h2', { id: 'ev-title' }, `Documented events involving ${whoTitle}`),
      h('p', { class: 'muted small' }, 'Each event is checked automatically: the quoted sentence must appear word for word in the retrieved document. Events are shown for context only; the measures above do not use them.'),
      h('ol', { class: 'evlist' }, events.map((e, i) => evidenceRow(e, i + 1)))) : null,
    h('section', { class: 'panel', 'aria-labelledby': 'trust-title' }, h('h2', { id: 'trust-title' }, 'Why trust this, and why not?'),
      h('dl', { class: 'kv' }, h('dt', null, 'In one line'), h('dd', null, kpi.formula),
        h('dt', null, 'Window'), h('dd', null, `Trailing ${meta.windowWeeks} weeks, recomputed every ${meta.stepWeeks} weeks, from ${meta.dataFrom} to ${meta.dataTo}.`),
        h('dt', null, 'Source'), h('dd', null, meta.source),
        h('dt', null, 'Data gaps'), h('dd', null, meta.dataGaps.length ? meta.dataGaps.map((x) => `${x.from} to ${x.to}`).join('; ') + ' (excluded from every statistic, never filled in)' : 'none')),
      table('Backtest of the one-to-four-quarter projections (past forecasts scored against what happened)', ['Horizon', 'Model used', 'Error vs "no change"', '80% band', '95% band', 'Past forecasts'], btRows),
      h('ul', null, h('li', null, 'The bands are the model\u2019s own past errors, not a promise: real events (wars, treaties) can move a measure outside them.'),
        h('li', null, 'News events are coded by machine. Counts and tone reflect media attention as well as behavior, and the coding makes mistakes.'),
        h('li', null, 'These measures describe what countries did, not why. They say nothing about intent or about whether an action was justified.')),
      h('details', null, h('summary', null, 'Show the numbers behind the chart'), table(`${kpi.title}, ${whoTitle}`, ['Window ends', 'Value', 'Weeks with data'], dataRows))),
    h('section', { class: 'panel callout-coverage', 'aria-labelledby': 'sh-title' }, h('h2', { id: 'sh-title' }, 'Not measured yet: the shadow of the future'),
      h('p', null, 'How far ahead countries have committed themselves (treaties in force, review dates, scheduled talks) cannot be read from event counts. We tested a proxy and it pointed the wrong way, so we do not show it. It needs treaty and institution data, which we are adding.')));
}
