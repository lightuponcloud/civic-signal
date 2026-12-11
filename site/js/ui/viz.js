// SVG chart builders for the live KPI views. Attributes and CSS classes only (the CSP forbids inline styles).
import { svg } from './dom.js';
import { dayNumber } from '../lib/kpis.js';

export function niceTicks(min, max, count = 5) {
  if (!(max > min)) { max = min + 1; }
  const span = max - min;
  const rough = span / Math.max(count - 1, 1);
  const mag = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= rough) ?? 10 * mag;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.abs(v) < 1e-12 ? 0 : +v.toFixed(10));
  return { lo, hi, ticks };
}

const yearTicks = (d0, d1) => {
  const y0 = new Date(d0 * 86400000).getUTCFullYear();
  const y1 = new Date(d1 * 86400000).getUTCFullYear();
  const out = [];
  for (let y = y0 + 1; y <= y1; y++) out.push({ x: Math.floor(Date.UTC(y, 0, 1) / 86400000), label: String(y) });
  return out;
};

/**
 * Line chart with an observed series, an optional projection fan (80% and 95% bands) and optional event markers.
 * obs: { dates: ISO[], values: (number|null)[], partial: boolean[] }  proj: { dates: ISO[], value[], lo80[], hi80[], lo95[], hi95[] }
 * markers: [{ date: ISO, n: number }]
 */
export function lineChart({ id, title, desc, obs, obsBand, proj, markers = [], yFmt = (v) => String(v), yLabel = '', width = 900, height = 420, onSelect = null }) {
  const ml = 64, mr = 20, mt = 28, mb = 46;
  const xs = obs.dates.map(dayNumber);
  const px = proj ? proj.dates.map(dayNumber) : [];
  const x0 = xs[0], x1 = Math.max(xs[xs.length - 1], ...(px.length ? px : [0]));
  const all = [...obs.values, ...(obsBand ? [...obsBand.lo, ...obsBand.hi] : []), ...(proj ? [...proj.lo95, ...proj.hi95, ...proj.value] : [])].filter(Number.isFinite);
  const { lo, hi, ticks } = niceTicks(Math.min(...all), Math.max(...all), 5);
  const sx = (d) => ml + ((d - x0) / (x1 - x0 || 1)) * (width - ml - mr);
  const sy = (v) => height - mb - ((v - lo) / (hi - lo || 1)) * (height - mt - mb);
  const pts = (dArr, vArr) => dArr.map((d, i) => (Number.isFinite(vArr[i]) ? `${sx(dayNumber(d)).toFixed(1)},${sy(vArr[i]).toFixed(1)}` : null)).filter(Boolean).join(' ');
  const root = svg('svg', { viewBox: `0 0 ${width} ${height}`, role: 'img', class: 'kchart', 'aria-labelledby': `${id}-t ${id}-d` },
    svg('title', { id: `${id}-t` }, title), svg('desc', { id: `${id}-d` }, desc));
  for (const t of ticks) {
    root.append(svg('line', { x1: ml, x2: width - mr, y1: sy(t).toFixed(1), y2: sy(t).toFixed(1), class: t === 0 ? 'kc-grid kc-zero' : 'kc-grid' }),
      svg('text', { x: ml - 8, y: (sy(t) + 4).toFixed(1), class: 'kc-label', 'text-anchor': 'end' }, yFmt(t)));
  }
  for (const t of yearTicks(x0, x1)) {
    root.append(svg('line', { x1: sx(t.x).toFixed(1), x2: sx(t.x).toFixed(1), y1: mt, y2: height - mb, class: 'kc-vgrid' }),
      svg('text', { x: sx(t.x).toFixed(1), y: height - mb + 18, class: 'kc-label', 'text-anchor': 'middle' }, t.label));
  }
  if (yLabel) root.append(svg('text', { x: 14, y: mt - 12, class: 'kc-label' }, yLabel));
  if (obsBand) {
    const ok = obs.dates.map((_, i) => i).filter((i) => Number.isFinite(obsBand.lo[i]) && Number.isFinite(obsBand.hi[i]));
    if (ok.length > 1) {
      const top = ok.map((i) => `${sx(xs[i]).toFixed(1)},${sy(obsBand.hi[i]).toFixed(1)}`);
      const bot = ok.map((i) => `${sx(xs[i]).toFixed(1)},${sy(obsBand.lo[i]).toFixed(1)}`).reverse();
      root.append(svg('polygon', { points: [...top, ...bot].join(' '), class: 'kc-band80' }));
    }
  }
  if (proj) {
    const area = (loArr, hiArr) => {
      const top = proj.dates.map((d, i) => `${sx(dayNumber(d)).toFixed(1)},${sy(hiArr[i]).toFixed(1)}`);
      const bot = proj.dates.map((d, i) => `${sx(dayNumber(d)).toFixed(1)},${sy(loArr[i]).toFixed(1)}`).reverse();
      const lastObs = `${sx(xs[xs.length - 1]).toFixed(1)},${sy(obs.values[obs.values.length - 1]).toFixed(1)}`;
      return [lastObs, ...top, ...bot, lastObs].join(' ');
    };
    root.append(svg('polygon', { points: area(proj.lo95, proj.hi95), class: 'kc-band95' }), svg('polygon', { points: area(proj.lo80, proj.hi80), class: 'kc-band80' }));
    const nowX = sx(xs[xs.length - 1]).toFixed(1);
    root.append(svg('line', { x1: nowX, x2: nowX, y1: mt, y2: height - mb, class: 'kc-now' }), svg('text', { x: nowX, y: mt - 8, class: 'kc-label', 'text-anchor': 'middle' }, 'now'));
    root.append(svg('polyline', { points: `${sx(xs[xs.length - 1]).toFixed(1)},${sy(obs.values[obs.values.length - 1]).toFixed(1)} ${pts(proj.dates, proj.value)}`, class: 'kc-proj', fill: 'none' }));
  }
  root.append(svg('polyline', { points: pts(obs.dates, obs.values), class: 'kc-obs', fill: 'none' }));
  for (const m of markers) {
    const x = sx(dayNumber(m.date));
    if (x < ml || x > width - mr) continue;
    root.append(svg('line', { x1: x.toFixed(1), x2: x.toFixed(1), y1: height - mb - 10, y2: height - mb, class: 'kc-marker-line' }),
      svg('text', { x: x.toFixed(1), y: height - mb - 14, class: 'kc-marker', 'text-anchor': 'middle' }, String(m.n)));
  }
  // Every window is a clickable dot; hollow dots mark windows with missing data. Arrow keys move between dots, Enter opens the explanation.
  const items = [];
  obs.dates.forEach((d, i) => { if (Number.isFinite(obs.values[i])) items.push({ kind: 'obs', i, x: sx(xs[i]), y: sy(obs.values[i]), partial: !!obs.partial?.[i] }); });
  if (proj) proj.dates.forEach((d, i) => { if (Number.isFinite(proj.value[i])) items.push({ kind: 'proj', i, x: sx(px[i]), y: sy(proj.value[i]), partial: false }); });
  items.forEach((it, k) => {
    root.append(svg('circle', { cx: it.x.toFixed(1), cy: it.y.toFixed(1), r: 11, class: 'kc-hit', 'data-k': k }),
      svg('circle', { cx: it.x.toFixed(1), cy: it.y.toFixed(1), r: it.kind === 'obs' ? 3.2 : 4.6, class: it.kind === 'proj' ? 'kc-dot kc-dot-proj' : it.partial ? 'kc-dot kc-dot-partial' : 'kc-dot', 'aria-hidden': 'true' }));
  });
  if (onSelect && items.length) {
    let cur = Math.max(0, items.findIndex((it) => it.kind === 'proj') - 1);
    if (cur < 0 || !proj) cur = items.filter((it) => it.kind === 'obs').length - 1;
    const ring = svg('circle', { r: 8, class: 'kc-focus', cx: items[cur].x.toFixed(1), cy: items[cur].y.toFixed(1), visibility: 'hidden' });
    root.append(ring);
    root.setAttribute('tabindex', '0');
    root.setAttribute('aria-roledescription', 'interactive chart');
    const move = (k) => { cur = Math.max(0, Math.min(items.length - 1, k)); ring.setAttribute('cx', items[cur].x.toFixed(1)); ring.setAttribute('cy', items[cur].y.toFixed(1)); ring.setAttribute('visibility', 'visible'); };
    root.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { move(cur + 1); e.preventDefault(); } else if (e.key === 'ArrowLeft') { move(cur - 1); e.preventDefault(); }
      else if (e.key === 'Home') { move(0); e.preventDefault(); } else if (e.key === 'End') { move(items.length - 1); e.preventDefault(); }
      else if (e.key === 'Enter' || e.key === ' ') { move(cur); onSelect({ kind: items[cur].kind, index: items[cur].i }, root); e.preventDefault(); }
    });
    root.addEventListener('focus', () => move(cur));
    root.addEventListener('blur', () => ring.setAttribute('visibility', 'hidden'));
    root.addEventListener('click', (e) => { const hit = e.target.closest?.('.kc-hit'); if (hit) { const it = items[+hit.getAttribute('data-k')]; move(+hit.getAttribute('data-k')); onSelect({ kind: it.kind, index: it.i }, root); } });
  }  return root;
}

export function sparkline(values, { width = 160, height = 44, label = '' } = {}) {
  const xs = values.map((v, i) => [i, v]).filter(([, v]) => Number.isFinite(v));
  const root = svg('svg', { viewBox: `0 0 ${width} ${height}`, class: 'spark', role: 'img', 'aria-label': label || 'trend sparkline' });
  if (xs.length < 2) return root;
  const min = Math.min(...xs.map(([, v]) => v)), max = Math.max(...xs.map(([, v]) => v));
  const sx = (i) => 2 + (i / (values.length - 1)) * (width - 4);
  const sy = (v) => height - 4 - ((v - min) / (max - min || 1)) * (height - 8);
  root.append(svg('polyline', { points: xs.map(([i, v]) => `${sx(i).toFixed(1)},${sy(v).toFixed(1)}`).join(' '), class: 'spark-line', fill: 'none' }),
    svg('circle', { cx: sx(xs[xs.length - 1][0]).toFixed(1), cy: sy(xs[xs.length - 1][1]).toFixed(1), r: 3, class: 'spark-dot' }));
  return root;
}

// Horizontal interval plot: one row per estimate with a point and a 95% range; the zero line is drawn.
export function forestPlot({ id, title, desc, rows, fmt = (v) => v.toFixed(2), xLabel = '', width = 900 }) {
  const ml = 200, mr = 30, mt = 34, rowH = 34, mb = 44;
  const height = mt + rows.length * rowH + mb;
  const vals = rows.flatMap((r) => [r.lo, r.hi, r.value]).filter(Number.isFinite);
  const { lo, hi, ticks } = niceTicks(Math.min(0, ...vals), Math.max(0, ...vals), 5);
  const sx = (v) => ml + ((v - lo) / (hi - lo || 1)) * (width - ml - mr);
  const root = svg('svg', { viewBox: `0 0 ${width} ${height}`, role: 'img', class: 'kchart', 'aria-labelledby': `${id}-t ${id}-d` }, svg('title', { id: `${id}-t` }, title), svg('desc', { id: `${id}-d` }, desc));
  for (const t of ticks) {
    root.append(svg('line', { x1: sx(t).toFixed(1), x2: sx(t).toFixed(1), y1: mt - 10, y2: height - mb + 4, class: t === 0 ? 'kc-grid kc-zero' : 'kc-vgrid' }),
      svg('text', { x: sx(t).toFixed(1), y: height - mb + 20, class: 'kc-label', 'text-anchor': 'middle' }, fmt(t)));
  }
  if (xLabel) root.append(svg('text', { x: (ml + width - mr) / 2, y: height - 6, class: 'kc-label', 'text-anchor': 'middle' }, xLabel));
  rows.forEach((r, i) => {
    const y = mt + i * rowH + rowH / 2;
    root.append(svg('text', { x: ml - 10, y: (y + 4).toFixed(1), class: 'kc-label kc-rowlabel', 'text-anchor': 'end' }, r.label));
    if (Number.isFinite(r.lo) && Number.isFinite(r.hi)) root.append(svg('line', { x1: sx(r.lo).toFixed(1), x2: sx(r.hi).toFixed(1), y1: y, y2: y, class: 'kc-whisker' }));
    if (Number.isFinite(r.value)) root.append(svg('circle', { cx: sx(r.value).toFixed(1), cy: y, r: 5.5, class: 'kc-point' }));
  });
  return root;
}

/**
 * Several measures on one chart, all on the same percentage scale: one coloured line per measure, its tested projection dashed beyond "now"
 * (with the 80% range as a light band) and a direct label at the end of each line, so nothing needs a legend.
 * series: [{ id, label, color, values: (number|null)[], proj: { dates, value[], lo80[], hi80[] } | null }]   dates: ISO[] aligned with values
 */
export function multiLineChart({ id, title, desc, dates, series, width = 900, height = 380 }) {
  const ml = 48, mr = 150, mt = 26, mb = 36;
  const xs = dates.map(dayNumber);
  const lastObs = xs[xs.length - 1];
  const projX = series.flatMap((s) => (s.proj ? s.proj.dates.map(dayNumber) : []));
  const x0 = xs[0], x1 = Math.max(lastObs, ...projX);
  const all = series.flatMap((s) => [...s.values, ...(s.proj ? s.proj.hi80 : [])]).filter(Number.isFinite);
  const { hi, ticks } = niceTicks(0, Math.max(...all) * 1.05, 5);
  const sx = (d) => ml + ((d - x0) / (x1 - x0 || 1)) * (width - ml - mr), sy = (v) => height - mb - (v / hi) * (height - mt - mb);
  const pts = (dArr, vArr) => dArr.map((d, i) => (Number.isFinite(vArr[i]) ? `${sx(d).toFixed(1)},${sy(vArr[i]).toFixed(1)}` : null)).filter(Boolean).join(' ');
  const root = svg('svg', { viewBox: `0 0 ${width} ${height}`, role: 'img', class: 'kchart mlchart', 'aria-labelledby': `${id}-t ${id}-d` }, svg('title', { id: `${id}-t` }, title), svg('desc', { id: `${id}-d` }, desc));
  for (const t of ticks.filter((v) => v <= hi + 1e-9)) {
    root.append(svg('line', { x1: ml, x2: width - mr, y1: sy(t).toFixed(1), y2: sy(t).toFixed(1), class: t === 0 ? 'kc-grid kc-zero' : 'kc-grid' }), svg('text', { x: ml - 8, y: (sy(t) + 4).toFixed(1), class: 'kc-label', 'text-anchor': 'end' }, `${Math.round(t * 100)}%`));
  }
  for (const t of yearTicks(x0, x1)) {
    if ((+t.label) % 2 === 0 || x1 - x0 < 2000) root.append(svg('line', { x1: sx(t.x).toFixed(1), x2: sx(t.x).toFixed(1), y1: mt, y2: height - mb, class: 'kc-vgrid' }), svg('text', { x: sx(t.x).toFixed(1), y: height - mb + 18, class: 'kc-label', 'text-anchor': 'middle' }, t.label));
  }
  const nowX = sx(lastObs).toFixed(1);
  root.append(svg('line', { x1: nowX, x2: nowX, y1: mt, y2: height - mb, class: 'kc-now' }), svg('text', { x: nowX, y: mt - 10, class: 'kc-label', 'text-anchor': 'middle' }, 'now \u2192 projection'));
  const ends = [];
  for (const s of series) {
    if (s.proj) {
      const top = s.proj.dates.map((d, i) => `${sx(dayNumber(d)).toFixed(1)},${sy(s.proj.hi80[i]).toFixed(1)}`);
      const bot = s.proj.dates.map((d, i) => `${sx(dayNumber(d)).toFixed(1)},${sy(s.proj.lo80[i]).toFixed(1)}`).reverse();
      const last = `${nowX},${sy(s.values[s.values.length - 1]).toFixed(1)}`;
      root.append(svg('polygon', { points: [last, ...top, ...bot, last].join(' '), fill: s.color, 'fill-opacity': '0.16' }));
      root.append(svg('polyline', { points: `${last} ${pts(s.proj.dates.map(dayNumber), s.proj.value)}`, fill: 'none', stroke: s.color, 'stroke-width': 2.6, 'stroke-dasharray': '7 5', 'stroke-linecap': 'round' }));
    }
    root.append(svg('polyline', { points: pts(xs, s.values), fill: 'none', stroke: s.color, 'stroke-width': 3.2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
    const endV = s.proj ? s.proj.value[s.proj.value.length - 1] : s.values[s.values.length - 1];
    ends.push({ s, y: sy(endV) });
  }
  // end labels, nudged apart so they never overlap
  ends.sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 34) ends[i].y = ends[i - 1].y + 34;
  for (const e of ends) {
    root.append(svg('circle', { cx: nowX, cy: sy(e.s.values[e.s.values.length - 1]).toFixed(1), r: 4.5, fill: e.s.color, stroke: '#04070d', 'stroke-width': 1.5 }),
      svg('text', { x: width - mr + 10, y: (e.y - 2).toFixed(1), class: 'ml-end', fill: e.s.color }, e.s.label), svg('text', { x: width - mr + 10, y: (e.y + 14).toFixed(1), class: 'kc-label' }, e.s.endNote ?? ''));
  }
  return root;
}
