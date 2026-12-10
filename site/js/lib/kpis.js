// Pure helpers for the live KPI layer. No DOM, no network: fully testable.
export const lastFinite = (arr) => { for (let i = arr.length - 1; i >= 0; i--) if (Number.isFinite(arr[i])) return { index: i, value: arr[i] }; return null; };

export const dayNumber = (iso) => Math.floor(Date.parse(`${iso}T00:00:00Z`) / 86400000);
export const addDays = (iso, d) => new Date((dayNumber(iso) + d) * 86400000).toISOString().slice(0, 10);

// Value `quartersAgo` windows before the latest finite value (null if unavailable).
export function previous(arr, quartersAgo = 4) {
  const l = lastFinite(arr);
  if (!l) return null;
  const v = arr[l.index - quartersAgo];
  return Number.isFinite(v) ? { index: l.index - quartersAgo, value: v } : null;
}

// Share of countries whose latest value is strictly lower than `value` (0..1). Used for plain "better than N% of countries" statements.
export function percentileRank(values, value) {
  const xs = values.filter(Number.isFinite);
  if (!xs.length || !Number.isFinite(value)) return null;
  return xs.filter((x) => x < value).length / xs.length;
}

// Is a change meaningful relative to the model's own 80% out-of-sample error band at that horizon?
export function trendVerdict(delta, q80, direction) {
  if (!Number.isFinite(delta)) return { label: 'not enough data', glyph: '\u25CB', tone: 'neutral' };
  if (!Number.isFinite(q80) || Math.abs(delta) < q80 / 2) return { label: 'about the same', glyph: '\u25B6', tone: 'neutral' };
  const up = delta > 0;
  const good = direction === 'neutral' ? null : (direction === 'higher_better') === up;
  const label = up ? 'higher' : 'lower';
  return { label, glyph: up ? '\u25B2' : '\u25BC', tone: good === null ? 'neutral' : good ? 'good' : 'warn' };
}

export const formatKpi = (id, v) => {
  if (!Number.isFinite(v)) return 'n/a';
  if (id === 'tone') return (v > 0 ? '+' : '') + v.toFixed(1);
  if (id === 'reciprocity' || id === 'steadiness') return v.toFixed(2);
  return `${Math.round(v * 100)}%`;
};

// One plain-language sentence per KPI, built only from numbers in the file (no hand-written claims about any country).
export function describeNow(kpi, block, endDate) {
  const l = lastFinite(block.series);
  if (!l) return 'Not enough data.';
  const prev = previous(block.series, 4);
  const p4 = block.projection?.['4'];
  const parts = [`Over the 52 weeks to ${endDate}: ${formatKpi(kpi.id, l.value)}`];
  if (prev) parts.push(`a year earlier: ${formatKpi(kpi.id, prev.value)}`);
  let s = parts.join('; ') + '.';
  if (p4 && Number.isFinite(p4.value)) s += ` One year ahead the model gives ${formatKpi(kpi.id, p4.value)} (80% range ${formatKpi(kpi.id, p4.lo80)} to ${formatKpi(kpi.id, p4.hi80)}).`;
  return s;
}

export const backtestLine = (kpi, h = '4') => {
  const b = kpi.backtest?.[h];
  if (!b) return 'No backtest available.';
  const pct = Number.isFinite(b.skillVsPersistence) ? Math.round(b.skillVsPersistence * 100) : null;
  const how = b.model === 'persistence' ? 'assuming nothing changes' : 'pulling each value toward its own long-run average';
  return pct === null ? 'No backtest available.' : `Backtest (${b.cases.toLocaleString('en')} past forecasts, ${h} quarter${h === '1' ? '' : 's'} ahead): the model, ${how}, had ${pct >= 0 ? pct + '% lower' : Math.abs(pct) + '% higher'} error than "no change".`;
};

// Landmark events relevant to a country code (verified only).
export const landmarksFor = (file, code) => (file?.events ?? []).filter((e) => e.status === 'verified_quote' && e.actors.includes(code));

// Projection arrays aligned to dates (h quarters after the last window end), or null when the model produced none.
export function projectionSeries(block, lastDate, stepWeeks = 13) {
  const hs = Object.keys(block.projection ?? {}).map(Number).filter((h) => Number.isFinite(block.projection[h]?.value)).sort((a, b) => a - b);
  if (!hs.length) return null;
  const pick = (k) => hs.map((h) => block.projection[h][k]);
  return { hs, dates: hs.map((h) => addDays(lastDate, h * stepWeeks * 7)), value: pick('value'), lo80: pick('lo80'), hi80: pick('hi80'), lo95: pick('lo95'), hi95: pick('hi95') };
}

// Terciles across countries for the "report card": 'strong' | 'mixed' | 'weak' (direction-aware; neutral KPIs are not graded).
export function grade(values, value, direction) {
  if (direction === 'neutral') return null;
  const r = percentileRank(values, value);
  if (r === null) return null;
  const score = direction === 'lower_better' ? 1 - r : r;
  return score >= 2 / 3 ? 'strong' : score >= 1 / 3 ? 'mixed' : 'weak';
}
