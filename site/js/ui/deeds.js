// The overview's billboard graphic: a scoreboard of deeds. One row per well-covered country, one line from "a year ago" to "now" to the model's
// projection one year ahead (with its tested 80% range). Rows are sorted from best to worst on the chosen measure; every row opens the country's scores.
// Built from the published kpis.json only; nothing is typed in here. SVG and DOM only, no external requests.
import { h, svg } from './dom.js';
import { prefersReducedMotion } from './fx.js';
import { lastFinite, previous, formatKpi, trendVerdict } from '../lib/kpis.js';

const ROWS = 12;
const W = 240, RH = 26, PAD = 10;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (x) => 1 - Math.pow(1 - x, 3);

export function mountDeeds(box, { measures, countries, defs, onSelect }) {
  let timer = 0, active = measures[0].id;
  const tabs = h('div', { class: 'dd-tabs', role: 'group', 'aria-label': 'Measure shown on the scoreboard' },
    measures.map((m) => h('button', { type: 'button', class: 'dd-tab', 'data-id': m.id, 'aria-pressed': String(m.id === active), onclick: () => { active = m.id; draw(); } }, m.label)));
  const explain = h('p', { class: 'dd-explain' });
  const cols = h('div', { class: 'dd-cols', 'aria-hidden': 'true' }, h('span', null, 'Country'), h('span', null, 'a year ago \u2192 now \u2192 a year ahead'), h('span', null, 'Now'), h('span', null, 'vs a year ago'));
  const rowsHost = h('ol', { class: 'dd-rows' });
  const caption = h('p', { class: 'dd-caption' });
  const key = h('div', { class: 'dd-key', 'aria-hidden': 'true' },
    h('span', null, svg('svg', { viewBox: '0 0 14 14', width: 14, height: 14 }, svg('circle', { cx: 7, cy: 7, r: 4, class: 'dd-prev' })), 'a year ago'),
    h('span', null, svg('svg', { viewBox: '0 0 14 14', width: 14, height: 14 }, svg('circle', { cx: 7, cy: 7, r: 5, class: 'dd-now' })), 'now (last 52 weeks)'),
    h('span', null, svg('svg', { viewBox: '0 0 14 14', width: 14, height: 14 }, svg('path', { d: 'M7 1l5 6-5 6-5-6z', class: 'dd-proj' })), 'a year ahead, with its tested range'));
  const say = h('div', { class: 'visually-hidden', 'aria-live': 'polite' });
  box.append(h('div', { class: 'dd-head' }, h('p', { class: 'dd-title' }, 'Deeds scoreboard'), tabs), explain, cols, rowsHost, key, caption, say);

  const pool = countries.filter((c) => measures.every((m) => lastFinite(c.kpis[m.id].series) && Number.isFinite(c.kpis[m.id].projection?.['4']?.value)))
    .sort((a, b) => b.eventsLatestYear - a.eventsLatestYear).slice(0, ROWS);

  function draw() {
    clearInterval(timer);
    const m = measures.find((x) => x.id === active), def = defs[m.id], q80 = def.backtest?.['4']?.q80;
    tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === active)));
    const data = pool.map((c) => {
      const blk = c.kpis[m.id], now = lastFinite(blk.series).value, prev = previous(blk.series, 4)?.value ?? now, p = blk.projection['4'];
      const v = trendVerdict(now - prev, q80, def.direction);   // the colour describes the change shown in the column: this year against last year
      return { c, now, prev, p, v };
    }).sort((a, b) => (def.direction === 'lower_better' ? a.now - b.now : b.now - a.now));
    const all = data.flatMap((d) => [d.now, d.prev, d.p.lo80, d.p.hi80]);
    let lo = Math.min(...all), hi = Math.max(...all); const pad = (hi - lo) * 0.04 || 0.01; lo -= pad; hi += pad;
    const sx = (v) => PAD + ((v - lo) / (hi - lo)) * (W - 2 * PAD);
    const els = data.map((d) => {
      const track = svg('line', { x1: PAD, x2: W - PAD, y1: RH / 2, y2: RH / 2, class: 'dd-track' });
      const band = svg('rect', { x: sx(d.p.lo80).toFixed(1), y: RH / 2 - 6, width: Math.max(2, sx(d.p.hi80) - sx(d.p.lo80)).toFixed(1), height: 12, rx: 3, class: 'dd-band' });
      const link = svg('line', { y1: RH / 2, y2: RH / 2, class: 'dd-link' });
      const prev = svg('circle', { cx: sx(d.prev).toFixed(1), cy: RH / 2, r: 4, class: 'dd-prev' });
      const now = svg('circle', { cy: RH / 2, r: 5.5, class: 'dd-now' });
      const px = sx(d.p.value), proj = svg('path', { d: `M${px.toFixed(1)} ${RH / 2 - 6}l5 6-5 6-5-6z`, class: 'dd-proj' });
      const sv = svg('svg', { class: 'dd-svg', viewBox: `0 0 ${W} ${RH}`, 'aria-hidden': 'true', focusable: 'false' }, track, band, link, prev, now, proj);
      const pts = Math.round((d.now - d.prev) * 100);
      const changeText = `${pts > 0 ? '+' : pts < 0 ? '\u2212' : ''}${Math.abs(pts)} ${Math.abs(pts) === 1 ? 'pt' : 'pts'}`;
      const meaning = d.v.tone === 'good' ? 'moved the good way by more than the usual year-to-year wobble' : d.v.tone === 'warn' ? 'moved the wrong way by more than the usual year-to-year wobble' : 'changed less than the usual year-to-year wobble';
      const label = `${d.c.name}: ${m.label} ${formatKpi(m.id, d.now)} now, ${formatKpi(m.id, d.prev)} a year ago (${changeText}, ${meaning}); model one year ahead ${formatKpi(m.id, d.p.value)} (80% range ${formatKpi(m.id, d.p.lo80)} to ${formatKpi(m.id, d.p.hi80)}). Press for details.`;
      const li = h('li', null, h('button', { type: 'button', class: 'dd-row', onclick: (e) => onSelect?.(d.c.code, e.currentTarget) },
        h('span', { class: 'dd-name' }, d.c.name), sv, h('span', { class: 'dd-val' }, formatKpi(m.id, d.now)),
        h('span', { class: `dd-trend tone-${d.v.tone}` }, h('span', { 'aria-hidden': 'true' }, `${pts > 0 ? '\u25B2' : pts < 0 ? '\u25BC' : '\u25B6'} `), changeText), h('span', { class: 'visually-hidden' }, `. ${label}`)));
      return { d, now, link, band, proj, sx, li };
    });
    rowsHost.replaceChildren(...els.map((e) => e.li));
    const frame = (p) => {
      const k = ease(p), fade = Math.max(0, Math.min(1, (p - 0.55) / 0.45));
      for (const e of els) {
        const x = lerp(e.sx(e.d.prev), e.sx(e.d.now), k);
        e.now.setAttribute('cx', x.toFixed(1)); e.link.setAttribute('x1', e.sx(e.d.prev).toFixed(1)); e.link.setAttribute('x2', x.toFixed(1));
        e.band.setAttribute('fill-opacity', (fade * 0.3).toFixed(2)); e.proj.setAttribute('fill-opacity', fade.toFixed(2));
      }
    };
    const best = data[0], worst = data[data.length - 1];
    explain.replaceChildren(h('strong', null, `${m.label}: `), `${m.line} `, h('span', { class: 'dd-good' }, def.direction === 'lower_better' ? 'Lower is better.' : 'Higher is better.'), m.theory ? ` Game theory: ${m.theory}` : '');
    caption.textContent = `The ${ROWS} most-covered countries, best first, over the last 52 weeks. Change is in percentage points: green moved the good way by more than the usual year-to-year wobble, amber the wrong way, grey less than the wobble. Press a row for the country.`;
    say.textContent = `${m.label}: best of the ${ROWS} most-covered countries is ${best.c.name} at ${formatKpi(m.id, best.now)}, lowest is ${worst.c.name} at ${formatKpi(m.id, worst.now)}.`;
    if (prefersReducedMotion()) { frame(1); return; }
    const t0 = performance.now();
    frame(0);
    timer = setInterval(() => { const p = Math.min(1, (performance.now() - t0) / 1800); frame(p); if (p >= 1) clearInterval(timer); }, 30);
  }
  draw();
  return { destroy() { clearInterval(timer); } };
}
