// Overview: say what this is in one screen, show the world right now, and send the reader to the three things they can do.
import { h, svg } from '../dom.js';
import { liveOnce } from '../data.js';
import { sparkline } from '../viz.js';
import { stateBox } from '../components.js';
import { mountNetwork } from '../network.js';
import { openPopup } from '../popup.js';
import { countUp } from '../fx.js';
import { lastFinite, previous, formatKpi, trendVerdict, grade } from '../../lib/kpis.js';

const HERO = [
  ['second_chances', 'Second chances', 'When two countries were both in conflict, how often the next week brought cooperation again.'],
  ['breaks_peace', 'Breaks the peace', 'When two countries were cooperating, how often one of them turned hostile the very next week.'],
  ['walk_the_talk', 'Walks the talk', 'Of all cooperative acts, the share that were deeds (aid, trade, deals) rather than words.'],
];
let net = null;
let pendingMount = null;

const icon = (...paths) => svg('svg', { class: 'card-icon', viewBox: '0 0 32 32', 'aria-hidden': 'true', focusable: 'false' }, paths.map((d) => svg('path', { d })));
const ICONS = {
  globe: () => icon('M16 3a13 13 0 1 0 0 26 13 13 0 0 0 0-26z', 'M3 16h26', 'M16 3c4 4 6 8.5 6 13s-2 9-6 13c-4-4-6-8.5-6-13s2-9 6-13z'),
  org: () => icon('M4 27h24', 'M6 27V13l10-7 10 7v14', 'M12 27v-8h8v8', 'M16 6v-3'),
  whatif: () => icon('M5 26V12M12 26V6M19 26V16M26 26V9', 'M3 26h26'),
  play: () => icon('M5 9h22a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-8a3 3 0 0 1 3-3z', 'M9 13v6M6 16h6', 'M21 14.5h.01M24 17.5h.01'),
};

function heroCard(kpi, label, line, block, q80) {
  const l = lastFinite(block.series), prev = previous(block.series, 4);
  const v = prev ? trendVerdict(l.value - prev.value, q80, kpi.direction) : trendVerdict(NaN, q80, kpi.direction);
  const num = h('span', { class: 'stat-num' }, formatKpi(kpi.id, l.value));
  countUp(num, l.value, (x) => formatKpi(kpi.id, x));
  return h('a', { class: 'stat-card rise', href: `#/world?kpi=${kpi.id}` }, h('span', { class: 'stat-label' }, label), num, h('span', { class: 'stat-line' }, line),
    h('span', { class: `stat-delta tone-${v.tone}` }, h('span', { 'aria-hidden': 'true' }, `${v.glyph} `), prev ? (v.label === 'about the same' ? `about the same as a year ago (${formatKpi(kpi.id, prev.value)})` : `${v.label} than a year ago (${formatKpi(kpi.id, prev.value)})`) : v.label),
    sparkline(block.series, { label: `${label}: trend over the last 12 years` }));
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
  const { kpis, meta, world, countries, network } = live.kpis;
  const byId = Object.fromEntries(kpis.map((k) => [k.id, k]));
  const names = Object.fromEntries(countries.map((c) => [c.code, c.name]));
  const years = Math.round((Date.parse(meta.dataTo) - Date.parse(meta.dataFrom)) / 31557600000);
  const netBox = h('div', { class: 'net-wrap' }, h('span', { class: 'net-hint', 'aria-hidden': 'true' }, 'click a country'),
    h('div', { class: 'net-legend', 'aria-hidden': 'true' }, h('span', null, h('i', { class: 'i-cyan' }), 'friendly'), h('span', null, h('i', { class: 'i-mag' }), 'hostile'), h('span', null, 'last 52 weeks')));
  const page = h('div', { class: 'home' },
    h('section', { class: 'hero', 'aria-labelledby': 'page-title' },
      h('div', { class: 'hero-text' },
        h('p', { class: 'eyebrow' }, 'A scoreboard for how nations behave'),
        h('h1', { id: 'page-title', tabindex: '-1' }, 'Is the world learning to ', h('em', null, 'cooperate'), '?'),
        h('p', { class: 'hero-sub' }, 'See how every country really treats the others, scored the same way for everyone from ', h('strong', null, `${years} years`), ' of news. Know whether peace is holding, whether words become deeds, and where things are heading.'),
        h('div', { class: 'cta-row' }, h('a', { class: 'btn', href: '#/world' }, 'Explore the countries'), h('a', { class: 'btn btn-ghost', href: '#/game-lab' }, 'Play the dilemma')),
        h('p', { class: 'hero-note' }, 'Free. No sign-up. Every number comes with the way it was made and how far to trust it.')),
      netBox),
    h('section', { 'aria-labelledby': 'h-now' }, h('h2', { id: 'h-now' }, 'The world right now'),
      h('div', { class: 'stats' }, HERO.map(([id, label, line]) => heroCard(byId[id], label, line, world[id], byId[id].backtest?.['4']?.q80)))),
    h('section', { 'aria-labelledby': 'h-do' }, h('h2', { id: 'h-do' }, 'What you can do here'),
      h('div', { class: 'cards' },
        h('article', { class: 'card' }, h('h3', null, ICONS.globe(), 'Check any country'), h('p', null, `Six plain scores for ${countries.length} countries, each with a tested projection for the next year. Click any point on a chart to see what it means.`), h('a', { class: 'btn btn-ghost', href: '#/world' }, 'Open the scoreboard')),
        h('article', { class: 'card' }, h('h3', null, ICONS.org(), 'Test the big alliances'), h('p', null, 'Do members of NATO, the EU or BRICS treat each other better than they treat everyone else? See the evidence, with its margin of error.'), h('a', { class: 'btn btn-ghost', href: '#/organizations' }, 'Compare organizations')),
        h('article', { class: 'card' }, h('h3', null, ICONS.play(), 'Play the dilemma'), h('p', null, 'Why do rivals sometimes cooperate? Watch strategies compete and change the chance of meeting again to see when trust wins.'), h('a', { class: 'btn btn-ghost', href: '#/game-lab' }, 'Open the Game Lab')),
        h('article', { class: 'card' }, h('h3', null, ICONS.whatif(), 'Ask \u201Cwhat if?\u201D'), h('p', null, 'Take Russia and Ukraine, or any other pair. See how each side has really reacted, then replay the next year if one side played tit-for-tat, forgave more, or never forgave.'), h('a', { class: 'btn btn-ghost', href: '#/what-if' }, 'Try a scenario')))),
    h('section', { class: 'panel band', 'aria-labelledby': 'h-idea' },
      h('div', null, h('h2', { id: 'h-idea' }, 'The idea in one line'), h('p', { class: 'big-quote' }, 'Cooperation survives when ', h('span', null, 'the future matters'), ': when forgiveness is real, promises become deeds, and leaders expect to meet again.')),
      h('div', null, h('p', null, 'Political scientists found this by running tournaments of strategies for the prisoner\u2019s dilemma. Civic Signal turns those findings into scores you can check for any country, so nobody has to take a politician\u2019s word for it.'),
        h('p', null, h('a', { href: '#/ideas' }, 'Read the ideas behind it'), ' \u00B7 ', h('a', { href: '#/method' }, 'How we measure')))),
    h('p', { class: 'muted small' }, `Based on machine-coded news events from ${meta.dataFrom} to ${meta.dataTo}. These describe what countries did, not why, and are not verdicts on intent or legitimacy.`));
  pendingMount = () => {
    net?.destroy();
    net = mountNetwork(netBox, { nodes: network.nodes, edges: network.edges, names, onSelect: (code, opener) => countryPopup(code, live, opener) });
  };
  return page;
}

// Called by the router once the page is in the document, so the canvas can measure itself.
export function afterRender() { pendingMount?.(); pendingMount = null; }
