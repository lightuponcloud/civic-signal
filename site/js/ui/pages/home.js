import { h, ul } from '../dom.js';
import { kindBadge, pageHeader, chip, snapshotStrip } from '../components.js';

const MODULES = [
  ['#/accountability', 'Accountability Ledger', 'fact', 'Documented actions and public commitments compared with later records.'],
  ['#/agreements', 'Agreements & Coverage', 'fact', 'Agreement status, parties, and scoped possible gaps with source coverage.'],
  ['#/patterns', 'Strategic Patterns', 'candidate_pattern', 'Tentative game-theory lenses on evidence-backed cases, with abstention.'],
  ['#/forecasts', 'Forecasts & What to Watch', 'forecast', 'Resolvable forecasts and neutral things to check.'],
  ['#/knowledge', 'Knowledge Tree', 'interpretation', 'Events and teaching illustrations linked to mechanisms, theory and caveats.'],
  ['#/game-lab', 'Game Lab', 'simulation', 'A separate educational Iterated Prisoner\'s Dilemma simulator.'],
];

export function render(store) {
  const m = store.manifest;
  return h('div', null,
    pageHeader('Civic Signal', 'A transparent public-interest monitoring system for sourced public decisions, international agreements, documented conflict histories, tentative strategic-pattern analysis and carefully qualified forecasts.', null),
    m.dataMode === 'synthetic_fixtures_only'
      ? h('div', { class: 'callout callout-fixture', role: 'note' }, h('strong', null, 'Demonstration data only. '), m.scopeStatement)
      : null,
    h('h2', null, 'What is live and what is not'),
    h('ul', null,
      h('li', null, `Live source providers publishing: ${m.coverage.liveProviderCount}.`),
      h('li', null, `Synthetic fixture records: ${Object.values(store.data).flat().filter((r) => r.dataClass === 'fixture').length}.`),
      h('li', null, `Real providers in the registry: ${store.data.providers.filter((p) => p.dataClass === 'live').length}, all candidate/unverified (see Sources & Coverage).`),
      h('li', null, `Records withheld pending review or failing the gate: ${m.withheld.length}.`)),
    h('h2', null, 'Modules'),
    h('div', { class: 'grid' }, MODULES.map(([href, title, kind, text]) => h('a', { class: `tile tile-${kind}`, href }, h('span', { class: 'tile-title' }, title), kindBadge(kind), h('span', null, text)))),
    h('h2', null, 'What this is not'),
    ul([
      'It is not a partisan persuasion tool, a substitute for journalism, or an oracle.',
      'It cannot guarantee that anyone will not deceive the public, determine intent from a mismatch, or replace independent reporting and civic judgment.',
      'Game Lab results are teaching simulations. They are never evidence about real people, governments or outcomes.',
      'Forecasts are testable estimates about defined outcomes, not promises or facts.']),
    h('h2', null, 'How labels work'),
    h('p', null, 'Fact, interpretation, causal hypothesis, candidate strategic pattern, forecast, watch suggestion and simulation are kept visibly distinct: ',
      kindBadge('fact'), ' ', kindBadge('interpretation'), ' ', kindBadge('causal_hypothesis'), ' ', kindBadge('candidate_pattern'), ' ', kindBadge('forecast'), ' ', kindBadge('recommendation_to_watch'), ' ', kindBadge('simulation'), ' ', kindBadge('fixture')),
    h('h2', null, 'Review queue'),
    h('p', null, m.reviewQueue.length ? `${m.reviewQueue.length} proposed record(s) await human review and are not published.` : 'The review queue is empty.'));
}
