// Overview: say what this is in one screen, show the world right now, and send the reader to the three things they can do.
import { h, svg } from '../dom.js';
import { liveOnce } from '../data.js';
import { multiLineChart } from '../viz.js';
import { stateBox } from '../components.js';
import { mountDeeds } from '../deeds.js';
import { openPopup } from '../popup.js';
import { lastFinite, previous, formatKpi, trendVerdict, grade, projectionSeries } from '../../lib/kpis.js';

const HERO = [
  { id: 'second_chances', label: 'Second chances', color: '#7cf2b0', line: 'After a week of conflict between two countries, how often the next week brought cooperation again.',
    theory: 'forgiveness. Rivals that never forgive lock themselves into feuds.', good: 'Higher is better: conflicts do not get stuck.',
    says: (v) => `After a week of conflict, the next week brought cooperation again ${Math.round(v * 100)}% of the time.` },
  { id: 'breaks_peace', label: 'Breaks the peace', color: '#ff6fb1', line: 'After a week of cooperation, how often one of the two turned hostile the very next week.',
    theory: 'niceness. The strategies that win are never the first to turn hostile.', good: 'Lower is better: peace holds.',
    says: (v) => `After a week of cooperation, one side turned hostile the next week ${Math.round(v * 100)}% of the time.` },
  { id: 'walk_the_talk', label: 'Walks the talk', color: '#5ce1ff', line: 'Of all cooperative acts, the share that were deeds (aid, trade, deals) rather than words.',
    theory: 'costly signals. Words are cheap, so only deeds build trust.', good: 'Higher is better: promises are followed by action.',
    says: (v) => `${Math.round(v * 100)}% of cooperative acts were deeds (aid, trade, deals); the rest were words.` },
];let net = null;
let pendingMount = null;

const icon = (...paths) => svg('svg', { class: 'card-icon', viewBox: '0 0 32 32', 'aria-hidden': 'true', focusable: 'false' }, paths.map((d) => svg('path', { d })));
const ICONS = {
  globe: () => icon('M16 3a13 13 0 1 0 0 26 13 13 0 0 0 0-26z', 'M3 16h26', 'M16 3c4 4 6 8.5 6 13s-2 9-6 13c-4-4-6-8.5-6-13s2-9 6-13z'),
  org: () => icon('M4 27h24', 'M6 27V13l10-7 10 7v14', 'M12 27v-8h8v8', 'M16 6v-3'),
  whatif: () => icon('M5 26V12M12 26V6M19 26V16M26 26V9', 'M3 26h26'),
  play: () => icon('M5 9h22a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-8a3 3 0 0 1 3-3z', 'M9 13v6M6 16h6', 'M21 14.5h.01M24 17.5h.01'),
};

// One chart, three lines: the world's three habits over the whole record, each with its tested projection, then what each line means.
function worldSection(live, byId) {
  const { meta, world } = live.kpis;
  const last = meta.windowEnds[meta.windowEnds.length - 1];
  const rows = HERO.map((m) => {
    const block = world[m.id], l = lastFinite(block.series), prev = previous(block.series, 4);
    const pts = prev ? Math.round((l.value - prev.value) * 100) : null;
    const v = prev ? trendVerdict(l.value - prev.value, byId[m.id].backtest?.['4']?.q80, byId[m.id].direction) : null;
    return { m, block, now: l.value, prev: prev?.value, pts, tone: v?.tone ?? 'neutral' };
  });
  const chart = multiLineChart({
    id: 'world-lines', title: 'The three habits of the world over time', dates: meta.windowEnds,
    desc: `${rows.map((r) => `${r.m.label}: ${formatKpi(r.m.id, r.now)} now`).join('; ')}. Dashed lines are the tested projection for the next year with its 80% range.`,
    series: rows.map((r) => ({ id: r.m.id, label: r.m.label, color: r.m.color, values: r.block.series, proj: projectionSeries(r.block, last, meta.stepWeeks), endNote: `${formatKpi(r.m.id, r.now)} now` })),
  });
  const cards = rows.map((r) => h('a', { class: 'wl-card', href: `#/world?kpi=${r.m.id}` },
    h('span', { class: 'wl-name' }, h('i', { class: `wl-sw wl-${r.m.id}` }), r.m.label),
    h('span', { class: 'wl-num' }, formatKpi(r.m.id, r.now)),
    r.pts === null ? null : h('span', { class: `wl-delta tone-${r.tone}` }, h('span', { 'aria-hidden': 'true' }, `${r.pts > 0 ? '\u25B2' : r.pts < 0 ? '\u25BC' : '\u25B6'} `), `${r.pts > 0 ? '+' : r.pts < 0 ? '\u2212' : ''}${Math.abs(r.pts)} pts vs a year ago (${formatKpi(r.m.id, r.prev)})`),
    h('span', { class: 'wl-says' }, r.m.says(r.now)),
    h('span', { class: 'wl-good' }, r.m.good),
    h('span', { class: 'wl-theory' }, 'Game theory: ', r.m.theory)));
  return h('section', { 'aria-labelledby': 'h-now' }, h('h2', { id: 'h-now' }, 'The world right now, in three lines'),
    h('div', { class: 'panel wl-panel' }, chart, h('p', { class: 'chart-hint' }, 'Solid: what happened. Dashed with a band: the model\u2019s projection for the next year and its 80% range, tested against the past.')),
    h('div', { class: 'wl-grid' }, cards));
}
function countryPopup(code, live, opener) {
  const { kpis, countries, network } = live.kpis;
  const c = countries.find((x) => x.code === code);
  const names = Object.fromEntries(countries.map((x) => [x.code, x.name]));
  const defs = Object.fromEntries(kpis.map((k) => [k.id, k]));
  const rows = ['tone', 'second_chances', 'breaks_peace', 'walk_the_talk'].map((id) => {
    const l = lastFinite(c.kpis[id].series);
    const g = l ? grade(countries.map((x) => lastFinite(x.kpis[id].series)?.value), l.value, defs[id].direction) : null;
    return h('li', null, `${defs[id].title}: `, h('strong', null, formatKpi(id, l?.value)), g ? ` (${g} compared with other countries)` : '');
  });
  const mine = network.edges.filter((e) => e.a === code || e.b === code).map((e) => ({ other: e.a === code ? e.b : e.a, tone: e.tone, events: e.events }));
  const best = [...mine].sort((a, b) => b.tone - a.tone).slice(0, 3), worst = [...mine].sort((a, b) => a.tone - b.tone).slice(0, 3);
  const fmt = (x) => `${names[x.other] ?? x.other} (${x.tone > 0 ? '+' : ''}${x.tone.toFixed(1)})`;
  openPopup({
    title: c.name, sub: `Trailing 52 weeks to ${live.kpis.network.windowEnd}`, opener,
    children: [h('ul', null, rows),
      best.length ? h('p', null, h('strong', null, 'Warmest ties: '), best.map(fmt).join(', ')) : null,
      worst.length ? h('p', null, h('strong', null, 'Coldest ties: '), worst.map(fmt).join(', ')) : null,
      h('p', { class: 'muted small' }, 'Pair figures are the average friendliness of everything the two countries did toward each other, from -10 (hostile) to +10 (friendly).'),
      h('p', null, h('a', { class: 'btn', href: `#/world?country=${code}` }, `Open the ${c.name} scoreboard`))],
  });
}

export async function render() {
  let live;
  try { live = await liveOnce(); } catch (e) {
    return h('div', null, h('h1', { id: 'page-title', tabindex: '-1' }, 'Is the world learning to cooperate?'), stateBox('error', 'The data could not be loaded.', e.message));
  }
  const { kpis, meta, countries } = live.kpis;
  const byId = Object.fromEntries(kpis.map((k) => [k.id, k]));
  const years = Math.round((Date.parse(meta.dataTo) - Date.parse(meta.dataFrom)) / 31557600000);
  const netBox = h('div', { class: 'dd-wrap' });
  const page = h('div', { class: 'home' },
    h('section', { class: 'hero', 'aria-labelledby': 'page-title' },
      h('div', { class: 'hero-text' },
        h('p', { class: 'eyebrow' }, 'A scoreboard for what leaders and governments do'),
        h('h1', { id: 'page-title', tabindex: '-1' }, 'Is the world learning to ', h('em', null, 'cooperate'), '?'),
        h('p', { class: 'hero-sub' }, 'Politicians make promises. The news records what they actually do. We score those deeds the same way for everyone, from ', h('strong', null, `${years} years`), ' of reports: who keeps the peace, who answers hostility with talks, whose words become deeds.'),
        h('p', { class: 'hero-sub' }, 'The scores come from ', h('a', { href: '#/game-lab' }, 'game theory'), ', the science of when rivals cooperate and when they turn on each other. Their trends show where today\u2019s actions are heading, so wars, crises and trade breakdowns can be seen coming while there is still time to act.'),
        h('div', { class: 'cta-row' }, h('a', { class: 'btn', href: '#/world' }, 'See who keeps their word'), h('a', { class: 'btn btn-ghost', href: '#/game-lab' }, 'Watch what wins')),
        h('p', { class: 'hero-note' }, 'Free. No sign-up. Every number comes with how it was made and how far to trust it. It describes what was done, not why.')),
      netBox),
    h('section', { class: 'panel band', 'aria-labelledby': 'h-idea' },
      h('div', null, h('h2', { id: 'h-idea' }, 'Why cooperation survives'), h('p', { class: 'big-quote' }, 'Cooperation survives when ', h('span', null, 'the future matters'), ': when forgiveness is real, promises become deeds, and leaders expect to meet again.')),
      h('div', null, h('p', null, 'Political scientists found this by running tournaments of strategies for the prisoner\u2019s dilemma. Civic Signal turns those findings into scores you can check for any country, so nobody has to take a politician\u2019s word for it.'),
        h('p', null, h('a', { href: '#/ideas' }, 'Read the ideas behind it'), ' \u00B7 ', h('a', { href: '#/method' }, 'How we measure')))),
    worldSection(live, byId),
    h('section', { 'aria-labelledby': 'h-do' }, h('h2', { id: 'h-do' }, 'What you can do here'),
      h('div', { class: 'cards' },
        h('article', { class: 'card' }, h('h3', null, ICONS.globe(), 'Check any country'), h('p', null, `Six plain scores for ${countries.length} countries, each with a tested projection for the next year. Click any point on a chart to see what it means.`), h('a', { class: 'btn btn-ghost', href: '#/world' }, 'Open the scoreboard')),
        h('article', { class: 'card' }, h('h3', null, ICONS.org(), 'Test the big alliances'), h('p', null, 'Do members of NATO, the EU or BRICS treat each other better than they treat everyone else? See the evidence, with its margin of error.'), h('a', { class: 'btn btn-ghost', href: '#/organizations' }, 'Compare organizations')),
        h('article', { class: 'card' }, h('h3', null, ICONS.play(), 'See what wins'), h('p', null, 'Why do rivals sometimes cooperate? Watch seven strategies compete for a thousand rounds, with and without mistakes, and see which one takes over and which get stuck in feuds.'), h('a', { class: 'btn btn-ghost', href: '#/game-lab' }, 'Open the Game Lab')),
        h('article', { class: 'card' }, h('h3', null, ICONS.whatif(), 'Ask \u201Cwhat if?\u201D'), h('p', null, 'Take Russia and Ukraine, or any other pair. See how each side has really reacted, then replay the next year if one side played tit-for-tat, forgave more, or never forgave.'), h('a', { class: 'btn btn-ghost', href: '#/what-if' }, 'Try a scenario')))),
    h('p', { class: 'muted small' }, `Based on machine-coded news events from ${meta.dataFrom} to ${meta.dataTo}. These describe what countries did, not why, and are not verdicts on intent or legitimacy.`));
  pendingMount = () => {
    net?.destroy();
    net = mountDeeds(netBox, { measures: HERO, countries, defs: byId, onSelect: (code, opener) => countryPopup(code, live, opener) });
  };
  return page;
}

// Called by the router once the page is in the document, so the canvas can measure itself.
export function afterRender() { pendingMount?.(); pendingMount = null; }
