// Graph 2: do organisations bring their members closer? Associations with uncertainty, never claims of proof.
import { h, table } from '../dom.js';
import { orgsOnce } from '../data.js';
import { lineChart, forestPlot } from '../viz.js';
import { stateBox } from '../components.js';
import { openPopup } from '../popup.js';

const fmt = (v) => (Number.isFinite(v) ? `${v > 0 ? '+' : ''}${v.toFixed(2)}` : 'n/a');

function reading(p, lo, hi) {
  if (!Number.isFinite(p)) return 'not enough data';
  if (lo > 0) return 'members treat each other better than outsiders';
  if (hi < 0) return 'members treat each other worse than outsiders';
  return 'no clear difference';
}

export async function render(_store, params = {}) {
  let data;
  try { data = await orgsOnce(); } catch (e) {
    return h('div', null, h('h1', { id: 'page-title', tabindex: '-1' }, 'Organizations'), stateBox('error', 'The organization data could not be loaded.', e.message));
  }
  const { meta, organizations } = data;
  const n = meta.windowEnds.length;
  const withData = organizations.filter((o) => o.premium && Number.isFinite(o.premium.series[n - 1]));
  const sel = withData.find((o) => o.id === params.org) ?? withData[0];
  const rows = [...withData].sort((a, b) => b.premium.series[n - 1] - a.premium.series[n - 1]).map((o) => {
    const i = n - 1, j = n - 21;
    return [h('a', { href: `#/organizations?org=${o.id}` }, o.name), String(o.premium.membersUsed[i]), `${fmt(o.premium.series[i])} (${fmt(o.premium.lo95[i])} to ${fmt(o.premium.hi95[i])})`,
      Number.isFinite(o.premium.series[j]) ? fmt(o.premium.series[j]) : 'n/a', reading(o.premium.series[i], o.premium.lo95[i], o.premium.hi95[i])];
  });
  const chart = lineChart({
    id: 'org-chart', title: `${sel.name}: how much better members treat each other than outsiders`,
    desc: `Insider premium over time for ${sel.name}, with a 95% range from resampling member countries. Above zero means members treat each other better than they treat non-members.`,
    obs: { dates: meta.windowEnds, values: sel.premium.series, partial: meta.windowEnds.map(() => false) }, obsBand: { lo: sel.premium.lo95, hi: sel.premium.hi95 },
    yFmt: (v) => fmt(v), yLabel: 'insider premium (friendliness points)',
    onSelect: ({ index }, opener) => openPopup({ title: sel.name, sub: `52 weeks ending ${meta.windowEnds[index]}`, opener, children: [
      h('div', { class: 'pop-num' }, fmt(sel.premium.series[index])),
      h('p', null, `Members of ${sel.name} showed on average ${fmt(sel.premium.series[index])} friendliness points toward each other compared with how they treated non-members (scale -10 hostile to +10 friendly). 95% range: ${fmt(sel.premium.lo95[index])} to ${fmt(sel.premium.hi95[index])}, from resampling the ${sel.premium.membersUsed[index]} member countries.`),
      h('p', { class: 'muted small' }, 'A positive value means insiders are friendlier to each other than to outsiders. It does not show that membership caused it: countries choose their partners.')] }),
  });
  const acc = sel.accessions;
  const dataRows = meta.windowEnds.map((d, i) => [d, fmt(sel.premium.series[i]), `${fmt(sel.premium.lo95[i])} to ${fmt(sel.premium.hi95[i])}`, String(sel.premium.membersUsed[i])]);
  return h('div', { class: 'orgs' },
    h('header', { class: 'page-head' }, h('h1', { id: 'page-title', tabindex: '-1' }, 'Do organizations bring members closer?'),
      h('p', { class: 'lead' }, 'For each organization: do its members treat each other better than they treat outsiders, and is that gap growing? These are associations, not proof that membership caused anything.')),
    h('section', { class: 'panel', 'aria-labelledby': 'rank-title' }, h('h2', { id: 'rank-title' }, 'Insider premium by organization, trailing 52 weeks'),
      table('Premium = average friendliness (Goldstein points) a member shows toward fellow members minus toward non-members, averaged over members. The range is 95%, from resampling member countries.', ['Organization', 'Members analysed', 'Premium now (95% range)', '5 years ago', 'Reading'], rows),
      h('p', { class: 'muted small' }, 'Select an organization to see its history. "No clear difference" means the range includes zero, not that the organization has no effect.')),
    h('section', { class: 'panel', 'aria-labelledby': 'org-title' }, h('h2', { id: 'org-title' }, sel.name),
      h('nav', { class: 'tabs', 'aria-label': 'Organizations' }, h('ul', null, withData.map((o) => h('li', null, h('a', { href: `#/organizations?org=${o.id}`, 'aria-current': o.id === sel.id ? 'page' : false }, o.name))))),
      chart,
      sel.caveats.length ? h('ul', { class: 'muted small' }, sel.caveats.map((c) => h('li', null, c))) : null,
      h('details', null, h('summary', null, 'Show the numbers behind the chart'), table(`${sel.name}: insider premium`, ['Window ends', 'Premium', '95% range', 'Members used'], dataRows))),
    acc.length ? h('section', { class: 'panel', 'aria-labelledby': 'acc-title' }, h('h2', { id: 'acc-title' }, `When countries joined ${sel.name}`),
      h('p', null, 'For each new member: how did its friendliness toward its new fellow members change in the year after joining, compared with its change toward non-members? Positive means friendlier to insiders than before, relative to outsiders.'),
      forestPlot({ id: 'acc-plot', title: `Change after joining ${sel.name}`, desc: 'Each row is one joining country. The point is the estimated change relative to non-members; the line is a 95% range. Ranges that cross zero are not distinguishable from no change.',
        rows: acc.map((a) => ({ label: `${a.name}, ${a.joined.slice(0, 7)}`, value: a.didTone, lo: a.lo95, hi: a.hi95 })), fmt: (v) => fmt(v), xLabel: 'change in friendliness toward insiders vs outsiders' }),
      table('Accession estimates', ['Country', 'Joined', 'Change (95% range)', 'Fellow members / non-members compared', 'Weeks after'], acc.map((a) => [a.name, a.joined, `${fmt(a.didTone)} (${fmt(a.lo95)} to ${fmt(a.hi95)})`, `${a.insiderPartners} / ${a.outsiderPartners}`, String(a.weeksAfter)])),
      h('p', { class: 'muted small' }, 'Few countries joined in this period, and most ranges include zero. Treat single results with caution: with many comparisons, a few will look significant by chance.')) : null,
    h('section', { class: 'panel', 'aria-labelledby': 'lim-title' }, h('h2', { id: 'lim-title' }, 'What this does not tell you'),
      h('ul', null,
        h('li', null, 'Countries choose their partners and organizations, so a premium can reflect friendship that came first.'),
        h('li', null, 'Membership dates come from Wikidata and are incomplete for some organizations (see caveats above).'),
        h('li', null, 'Efficiency (results per unit of cost) needs budget data that is not included yet.'),
        h('li', null, 'The measure is media-coded friendliness, not treaties kept or lives saved.'))),
    h('p', { class: 'muted small' }, `Membership: ${meta.membershipSource}. Events: ${meta.eventSource}. Updated ${meta.generatedAtUtc.slice(0, 10)}.`));
}
