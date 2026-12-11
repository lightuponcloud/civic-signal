// Sources and coverage: where every number and sentence comes from, what it covers, and what is missing. Figures come from the data files themselves.
import { h, table } from '../dom.js';
import { liveOnce, orgsOnce } from '../data.js';
import { stateBox } from '../components.js';

const PROVIDERS = [
  ['GDELT 1.0 daily event files', 'Who did what to whom, coded from news reports', 'All country scores, the network, the organization comparison', 'Free to use with citation. Machine-coded; counts reflect media attention as well as behavior.'],
  ['News articles linked from GDELT events', 'The text of individual reports', 'Recent reports (summary, one verified sentence and a link; the article text is not stored)', 'Fetched politely; robots.txt honoured; pages that block automated readers are skipped.'],
  ['UN Official Document System', 'Security Council resolutions and records', 'Documented events', 'Open symbol lookup.'],
  ['IAEA Board of Governors reports', 'Nuclear verification reports', 'Documented events', 'Public PDFs.'],
  ['UK Parliament open data', 'House of Commons Library briefing abstracts', 'Documented events', 'Open Parliament Licence.'],
  ['US government pages and the Congressional Research Service', 'Executive actions and research reports', 'Documented events', 'Public documents; read from an archived copy where the publisher blocks automated access.'],
  ['Internet Archive', 'Archived copies of web pages', 'Quote checks where a publisher blocks automated readers', 'The snapshot date is recorded next to every quote.'],
  ['Wikidata', 'Which countries belong to which organizations, and since when', 'Organization comparison', 'CC0. Start dates are incomplete for some organizations.'],
  ['Wikipedia', 'Encyclopedia text, pinned to a revision', 'Secondary support for a few dates and names', 'CC BY-SA. Events that rely on it are marked as mixed or secondary.'],
];

export async function render() {
  let live, orgs;
  try { [live, orgs] = await Promise.all([liveOnce(), orgsOnce().catch(() => null)]); } catch (e) {
    return h('div', null, h('h1', { id: 'page-title', tabindex: '-1' }, 'Sources and coverage'), stateBox('error', 'The data could not be loaded.', e.message));
  }
  const { meta, countries } = live.kpis;
  const lm = live.landmarks;
  const docs = new Map();
  for (const ev of lm?.events ?? []) for (const x of ev.excerpts) docs.set(`${x.publisher}|${x.title}`, [x.publisher, x.title, x.publishedAt ?? 'n/a', (x.retrievedAtUtc ?? '').slice(0, 10), `${(x.retrievalMethod ?? '').replace(/_/g, ' ')}${x.archiveSnapshot ? ` (archive ${x.archiveSnapshot})` : ''}`, x.tier]);
  const gaps = meta.dataGaps.length ? meta.dataGaps.map((g) => `${g.from} to ${g.to}`).join('; ') : 'none';
  return h('div', null,
    h('header', { class: 'page-head' }, h('h1', { id: 'page-title', tabindex: '-1' }, 'Sources and coverage'), h('p', { class: 'lead' }, 'Where every number and sentence on this site comes from, what it covers, and what is missing.')),
    h('section', { class: 'panel', 'aria-labelledby': 'cov' }, h('h2', { id: 'cov' }, 'Coverage at a glance'),
      h('dl', { class: 'kv' },
        h('dt', null, 'Period'), h('dd', null, `${meta.dataFrom} to ${meta.dataTo}`),
        h('dt', null, 'Countries scored'), h('dd', null, `${countries.length} shown; ${meta.countriesAnalysed} analysed. Countries are included by the volume of news about them, so small or little-reported countries are missing.`),
        h('dt', null, 'Missing data'), h('dd', null, `${gaps}. The event feed published nothing on those days; they are excluded and flagged on every chart, never filled in.`),
        h('dt', null, 'Organizations'), h('dd', null, orgs ? `${orgs.organizations.length} organizations, with membership from Wikidata.` : 'not loaded'),
        h('dt', null, 'Documented events'), h('dd', null, lm ? `${lm.counts.verified_quote ?? 0} events, each checked word for word against a retrieved source.` : 'not loaded'),
        h('dt', null, 'Language'), h('dd', null, 'News is coded across many languages by the data provider, but coverage is strongest in English-language and widely syndicated reporting.'))),
    h('section', { class: 'panel', 'aria-labelledby': 'prov' }, h('h2', { id: 'prov' }, 'Data providers'), table('What each source is used for', ['Source', 'What it gives us', 'Used for', 'Terms and caveats'], PROVIDERS)),
    docs.size ? h('section', { class: 'panel', 'aria-labelledby': 'docs' }, h('h2', { id: 'docs' }, 'Documents behind the documented events'),
      table(`${docs.size} documents retrieved by script; the hash of each file is recorded with its event`, ['Publisher', 'Document', 'Published', 'Retrieved', 'How', 'Kind'], [...docs.values()])) : null,
    h('section', { class: 'panel callout-coverage', 'aria-labelledby': 'miss' }, h('h2', { id: 'miss' }, 'What is not covered'),
      h('ul', null, h('li', null, 'The shadow of the future (treaties in force, review dates, scheduled talks): it needs treaty and institution data.'),
        h('li', null, 'Why a country did something, and whether it was justified. The scores describe behavior only.'),
        h('li', null, 'Countries and events that news coverage largely ignores.'),
        h('li', null, 'Efficiency of organizations (results per unit of cost): budget data is not included yet.'))));
}
