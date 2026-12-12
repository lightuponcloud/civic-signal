// Game Lab, real-world part: the same game among real countries, attached to documented events.
// One row per country that appears in the verified landmark events. Band: how friendly the country was in each 52-week window (cyan friendly,
// pink hostile, faded = mixed). Line: second chances, how often it went back to cooperation after a week of conflict (the real counterpart of
// forgiveness). Badges: documented events with a verified source sentence; press one to read it.
// Built only from the published kpis.json and landmarks.json. This module lives outside the Game Lab: the router mounts it on the Game Lab page,
// so simulation code and real-world code stay apart (see tests/isolation.test.js). Nothing here feeds the simulation.
import { h, svg } from '../dom.js';
import { liveOnce } from '../data.js';
import { openPopup } from '../popup.js';
import { lastFinite, previous, formatKpi, dayNumber } from '../../lib/kpis.js';

const W = 510, BAND_H = 12, LINE_TOP = 18, LINE_H = 26, BADGE_Y = 50, SVG_H = 58, CLUSTER_DAYS = 150;
const CROWN = 'M3 8l4 4 5-7 5 7 4-4-2 11H5z';

function sourceHref(ex) {
  if (ex.permalink) return ex.permalink;
  if (ex.archiveSnapshot && ex.sourceUrl?.startsWith('http')) return `https://web.archive.org/web/${ex.archiveSnapshot}/${ex.sourceUrl}`;
  if (ex.sourceUrl?.startsWith('http')) return ex.sourceUrl;
  if (ex.sourceUrl && /^S\//.test(ex.sourceUrl)) return `https://undocs.org/${ex.sourceUrl}`;
  return null;
}

function eventBlock(ev) {
  return h('li', { class: 'ev' },
    h('p', null, h('strong', null, `${ev.date}${ev.dateEnd ? ' to ' + ev.dateEnd : ''}`), ` ${ev.title}`),
    h('details', null, h('summary', null, `Source text (${ev.bestTier} source${ev.excerpts.length > 1 ? 's' : ''})`),
      ev.excerpts.map((e) => h('blockquote', null, h('p', null, `\u201C${e.quote}\u201D`),
        h('footer', { class: 'small' }, `${e.publisher}, ${e.title}${e.publishedAt ? ', ' + e.publishedAt : ''}. Retrieved ${e.retrievedAtUtc?.slice(0, 10)} by ${e.retrievalMethod?.replace(/_/g, ' ')}${e.archiveSnapshot ? ` (archived copy ${e.archiveSnapshot})` : ''}. `,
          sourceHref(e) ? h('a', { href: sourceHref(e), target: '_blank', rel: 'noopener noreferrer' }, 'open source') : null)))));
}

export async function render() {
  const live = await liveOnce();
  const { kpis, meta, countries } = live.kpis;
  const events = (live.landmarks?.events ?? []).filter((e) => e.status === 'verified_quote').sort((a, b) => a.date.localeCompare(b.date));
  if (!events.length) return h('span');
  const names = Object.fromEntries(countries.map((c) => [c.code, c.name]));
  const count = {};
  events.forEach((e) => e.actors.forEach((a) => { count[a] = (count[a] ?? 0) + 1; }));
  const rowsData = Object.keys(count).filter((c) => countries.some((x) => x.code === c)).sort((a, b) => count[b] - count[a] || (names[a] ?? a).localeCompare(names[b] ?? b))
    .map((code) => {
      const c = countries.find((x) => x.code === code), tone = c.kpis.tone.series, sc = c.kpis.second_chances.series;
      const now = lastFinite(sc), prev = previous(sc, 4);
      return { code, name: c.name, tone, sc, now: now?.value, pts: prev && now ? Math.round((now.value - prev.value) * 100) : null, evs: events.filter((e) => e.actors.includes(code)) };
    });
  const ends = meta.windowEnds.map(dayNumber), d0 = Math.min(ends[0] - 46, dayNumber(events[0].date) - 40), d1 = ends[ends.length - 1] + 46;
  const sx = (d) => ((d - d0) / (d1 - d0)) * W, cellW = (91 / (d1 - d0)) * W + 0.4;
  const all = rowsData.flatMap((r) => r.sc).filter(Number.isFinite), lo = Math.min(...all) - 0.02, hi = Math.max(...all) + 0.02;
  const sy = (v) => LINE_TOP + LINE_H - ((v - lo) / (hi - lo)) * LINE_H;
  const best = rowsData.filter((r) => Number.isFinite(r.now)).sort((a, b) => b.now - a.now)[0];
  const years = []; for (let y = new Date(d0 * 86400000).getUTCFullYear() + 1; y <= new Date(d1 * 86400000).getUTCFullYear(); y++) years.push(y);

  const rows = rowsData.map((r) => {
    const root = svg('svg', { class: 'rc-svg', viewBox: `0 0 ${W} ${SVG_H}`, 'aria-hidden': 'false', role: 'group', 'aria-label': `${r.name}: friendliness band, second-chances line and ${r.evs.length} documented events` });
    r.tone.forEach((v, i) => { if (Number.isFinite(v)) root.append(svg('rect', { x: (sx(ends[i]) - cellW / 2).toFixed(1), y: 0, width: cellW.toFixed(1), height: BAND_H, fill: v >= 0 ? '#b8dcb6' : '#e6a08a', 'fill-opacity': (0.15 + 0.85 * Math.min(1, Math.abs(v) / 1.2)).toFixed(2) })); });
    for (const y of years) root.append(svg('line', { x1: sx(Math.floor(Date.UTC(y, 0, 1) / 86400000)).toFixed(1), x2: sx(Math.floor(Date.UTC(y, 0, 1) / 86400000)).toFixed(1), y1: BAND_H + 2, y2: LINE_TOP + LINE_H, class: 'rc-year' }));
    root.append(svg('polyline', { points: r.sc.map((v, i) => (Number.isFinite(v) ? `${sx(ends[i]).toFixed(1)},${sy(v).toFixed(1)}` : null)).filter(Boolean).join(' '), class: 'rc-line', fill: 'none' }));
    // events: nearby ones share one badge
    const clusters = [];
    for (const ev of r.evs) { const d = dayNumber(ev.date), last = clusters[clusters.length - 1]; if (last && d - last.last <= CLUSTER_DAYS) { last.evs.push(ev); last.last = d; } else clusters.push({ evs: [ev], first: d, last: d }); }
    for (const cl of clusters) {
      const x = sx((cl.first + cl.last) / 2), n = cl.evs.length;
      const range = cl.evs[0].date === cl.evs[n - 1].date ? cl.evs[0].date : `${cl.evs[0].date} to ${cl.evs[n - 1].date}`;
      const g = svg('g', { class: 'rc-badge', tabindex: '0', role: 'button', 'aria-label': `${r.name}: ${n} documented event${n > 1 ? 's' : ''}, ${range}. Press to read the source${n > 1 ? 's' : ''}.` },
        svg('line', { x1: x.toFixed(1), x2: x.toFixed(1), y1: BAND_H, y2: BADGE_Y - 6, class: 'rc-tick' }),
        svg('circle', { cx: x.toFixed(1), cy: BADGE_Y, r: 8.5, class: 'rc-hit' }),
        svg('circle', { cx: x.toFixed(1), cy: BADGE_Y, r: n > 1 ? 6.5 : 4.5, class: 'rc-dot' }),
        n > 1 ? svg('text', { x: x.toFixed(1), y: BADGE_Y + 3, class: 'rc-n', 'text-anchor': 'middle' }, String(n)) : null);
      const open = () => openPopup({ title: `${r.name}: ${n} documented event${n > 1 ? 's' : ''}`, sub: range, opener: g, children: [h('ul', { class: 'evlist' }, cl.evs.map(eventBlock)),
        h('p', { class: 'muted small' }, 'Each event is checked automatically: the quoted sentence must appear word for word in the retrieved document. Events are shown for context only; the measures do not use them.')] });
      g.addEventListener('click', open); g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
      root.append(g);
    }
    const crown = best && r.code === best.code;
    return h('li', { class: 'rc-row' },
      h('span', { class: 'rc-name' }, r.name, crown ? svg('svg', { class: 'g-crown rc-crown', viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' }, svg('path', { d: CROWN })) : null, crown ? h('span', { class: 'visually-hidden' }, ' (highest second chances now)') : null),
      root,
      h('span', { class: 'rc-now' }, h('strong', null, Number.isFinite(r.now) ? formatKpi('second_chances', r.now) : 'n/a'), r.pts === null ? null : h('span', { class: 'rc-pts' }, `${r.pts > 0 ? '+' : r.pts < 0 ? '\u2212' : ''}${Math.abs(r.pts)} pts`)));
  });
  const axis = svg('svg', { class: 'rc-axis', viewBox: `0 0 ${W} 14`, 'aria-hidden': 'true', focusable: 'false' }, years.filter((y) => y % 2 === 0).map((y) => svg('text', { x: sx(Math.floor(Date.UTC(y, 0, 1) / 86400000)).toFixed(1), y: 11, class: 'kc-label', 'text-anchor': 'middle' }, String(y))));
  return h('section', { class: 'panel g-panel rc', 'aria-labelledby': 'g-h5' }, h('h2', { id: 'g-h5' }, 'The same game among real countries'),
    h('div', { class: 'rc-cols', 'aria-hidden': 'true' }, h('span', null, 'Country'), h('span', null, 'Friendliness (band) and second chances (line), 2013 to now; dots mark documented events'), h('span', null, 'Second chances now')),
    h('ol', { class: 'rc-rows', 'aria-label': 'Real countries with documented events' }, rows),
    h('div', { class: 'rc-cols rc-axisrow', 'aria-hidden': 'true' }, h('span', null), axis, h('span', null)),
    h('div', { class: 'g-key', 'aria-hidden': 'true' }, h('span', null, h('i', { class: 'k-coop' }), 'friendly weeks'), h('span', null, h('i', { class: 'k-defect' }), 'hostile weeks'), h('span', null, h('i', { class: 'k-mixed' }), 'faded: mixed'), h('span', null, h('i', { class: 'k-line' }), 'line: share of conflicts followed by cooperation'), h('span', null, h('i', { class: 'k-evdot' }), 'documented event (number: how many)')),
    h('p', { class: 'g-take' }, h('strong', null, `${best.name} has the most second chances right now (${formatKpi('second_chances', best.now)})`), ' of the countries with documented events: after a week of conflict it went back to cooperation that often. Second chances is the measured counterpart of forgiveness, shown here next to the events that tested it. These are media-coded behaviours: they describe what was done, not why.'),
    h('details', { class: 'g-how' }, h('summary', null, `All ${events.length} documented events`),
      h('ol', null, events.map((e) => h('li', null, h('strong', null, e.date), ` ${e.title} `, h('span', { class: 'muted small' }, `(${e.actors.map((a) => names[a] ?? a).join(', ')})`))))));
}
