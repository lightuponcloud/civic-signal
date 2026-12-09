import { h, fmtDate, ul, clear } from '../dom.js';
import { chip, kindBadge, provenance, pageHeader, reviewChip, fixtureTag, sourceLink } from '../components.js';
import { nowDate } from '../data.js';
import { effectiveWatchStatus, ageInDays } from '../../lib/evidence.js';
import { describeEstimate, forecastState, revisionsFor, scoreForecast, calibrationSummary } from '../../lib/forecast.js';
import { WATCH_STATUSES } from '../../schemas/forecasts.js';

const WS = { 'not yet observed': ['neutral', '\u25CB'], observed: ['good', '\u25CF'], contradicted: ['bad', '\u2715'], stale: ['warn', '\u26A0'], uncertain: ['warn', '?'] };
const FSTATE = { open: 'Open', past_deadline_unresolved: 'Past deadline - UNRESOLVED (not scored)', resolved: 'Resolved', annulled: 'Annulled' };

const QUESTIONS = [
  'Is there a concrete commitment, budget appropriation, legal authority, signed instrument, responsible body or implementation milestone - or only a public statement?',
  'Do later votes, budgets, regulations, contracts, official records and implementation reports match the stated commitment?',
  'Who receives the benefit, and who bears the direct, indirect or long-term costs?',
  'Is there independent verification, transparent reporting, an enforcement mechanism, or a remedy if commitments are missed?',
  'Are incentives weighted toward short-term visible gains while risks or costs are deferred? What cited evidence supports that?',
  'Are decision-makers, affected groups and the public working from the same information? Are channels for verification or contact restricted?',
  'What observable event would confirm, weaken or change a forecast, and what is its deadline?',
  'Which source, vote, budget line, audit, court decision, implementation milestone or independent report should be checked next?',
];

function signalCard(store, s, now) {
  const eff = effectiveWatchStatus(s, now);
  const [tone, glyph] = WS[eff.status];
  const f = s.forecastId ? store.by.forecasts.get(s.forecastId) : null;
  const age = ageInDays(`${s.lastChecked}T00:00:00Z`, now);
  return h('article', { class: 'card', id: s.id, dataset: { status: eff.status } },
    h('h3', null, s.title), fixtureTag(s), ' ', kindBadge('recommendation_to_watch'),
    h('p', null, chip(eff.status, tone, glyph), eff.stale ? ` (last recorded status: ${eff.recorded}; the check is ${age} days old, past its ${s.staleAfterDays}-day window)` : '', ' ', reviewChip(s.reviewStatus)),
    h('p', null, s.plainExplanation),
    h('dl', { class: 'kv' },
      h('dt', null, 'Case'), h('dd', null, s.caseLabel),
      h('dt', null, 'Why it matters'), h('dd', null, s.whyItMatters),
      h('dt', null, 'What it cannot establish'), h('dd', null, s.cannotEstablish),
      h('dt', null, 'Last checked'), h('dd', null, `${fmtDate(s.lastChecked)} (${age} days ago)`),
      h('dt', null, 'Deadline'), h('dd', null, s.deadline ? fmtDate(s.deadline) : 'none'),
      h('dt', null, 'Uncertainty'), h('dd', null, s.uncertainty),
      h('dt', null, 'Questions to ask'), h('dd', null, ul(s.neutralQuestions)),
      h('dt', null, 'Next check'), h('dd', null, s.nextCheck),
      h('dt', null, 'Linked forecast'), h('dd', null, f ? h('a', { href: `#/forecasts` , onclick: () => setTimeout(() => document.getElementById(f.id)?.scrollIntoView?.(), 50) }, f.question) : 'None')),
    provenance(store, s.claimIds, { title: 'Source records for this signal' }));
}

function forecastCard(store, f, now) {
  const d = store.data;
  const res = d.resolutions.find((r) => r.forecastId === f.id) ?? null;
  const state = forecastState(f, res, now);
  const revs = revisionsFor(f.id, d.forecastRevisions);
  const score = scoreForecast(f, d.forecastRevisions, res);
  return h('article', { class: 'card', id: f.id },
    h('h3', null, f.question), fixtureTag(f), ' ', kindBadge('forecast'), ' ', reviewChip(f.reviewStatus),
    h('p', null, chip(FSTATE[state], state === 'past_deadline_unresolved' ? 'warn' : 'neutral', '\u25F7')),
    h('p', { class: 'estimate' }, h('strong', null, 'Current estimate: '), describeEstimate(f.currentEstimate)),
    h('p', { class: 'small' }, f.currentEstimate.methodNote),
    h('dl', { class: 'kv' },
      h('dt', null, 'Outcome definition'), h('dd', null, f.outcomeDefinition),
      h('dt', null, 'Population / geography'), h('dd', null, f.populationOrGeography),
      h('dt', null, 'Start / deadline / horizon'), h('dd', null, `${fmtDate(f.startDate)} / ${fmtDate(f.deadline)} / ${f.horizonDescription}`),
      h('dt', null, 'Analyst and version'), h('dd', null, `${f.analyst.id} (${f.analyst.type}); ${f.modelOrRuleVersion}`),
      h('dt', null, 'Assumptions'), h('dd', null, ul(f.assumptions)),
      h('dt', null, 'Causal caveats'), h('dd', null, f.causalCaveats.length ? ul(f.causalCaveats) : 'None listed.'),
      h('dt', null, 'Missing facts'), h('dd', null, f.missingFacts.length ? ul(f.missingFacts) : 'None listed.'),
      h('dt', null, 'Alternative scenarios'), h('dd', null, ul(f.alternativeScenarios.map((s) => h('span', null, kindBadge('scenario'), ` ${s.label}: ${s.description}`)))),
      h('dt', null, 'Base rate / reference class'), h('dd', null, f.baseRate ? `${f.baseRate.referenceClass}. ${f.baseRate.note}` : 'None available.'),
      h('dt', null, 'What would change the estimate'), h('dd', null, ul(f.changeConditions)),
      h('dt', null, 'Resolution rule'), h('dd', null, `${f.resolution.rule} Source: ${f.resolution.source}. Expected resolution: ${fmtDate(f.resolution.expectedResolutionDate)}. Reviewer: ${f.resolution.reviewer?.id ?? 'not yet assigned'}.`),
      h('dt', null, 'Uncertainty'), h('dd', null, f.uncertainty)),
    h('h4', null, 'Observable indicators'),
    ul(f.indicators.map((i) => h('span', null, h('a', { href: `#/forecasts`, onclick: () => setTimeout(() => document.getElementById(i.watchSignalId)?.scrollIntoView?.(), 50) }, i.definition), ` Cadence: ${i.cadence}${i.deadline ? `; deadline ${fmtDate(i.deadline)}` : ''}. Raises confidence if: ${i.raisesConfidenceIf} Lowers it if: ${i.lowersConfidenceIf}`))),
    h('h4', null, 'Revision history (never overwritten)'),
    h('ol', { class: 'timeline' }, revs.map((r) => h('li', null, `${fmtDate(r.revisedOn)}: ${r.oldEstimate ? describeEstimate(r.oldEstimate) : 'no prior estimate'} -> ${describeEstimate(r.newEstimate)}. ${r.reason}`))),
    res
      ? h('div', { class: 'assessment' }, h('h4', null, 'Resolution'), h('p', null, `${res.outcome.replace(/_/g, ' ')}${res.resolvedOn ? ` on ${fmtDate(res.resolvedOn)}` : ''}. ${res.notes}`),
        score.scored ? h('p', null, `Brier score for the estimate in force at the deadline (${describeEstimate(revs.at(-1).newEstimate)}): ${score.brier.toFixed(3)}. Lower is better; a single score says little.`) : h('p', null, `Not scored: ${score.reason}.`))
      : h('p', { class: 'muted' }, state === 'past_deadline_unresolved' ? 'The deadline has passed and no reviewed resolution exists, so this forecast is neither correct nor incorrect yet.' : 'Not yet resolved.'),
    provenance(store, f.evidenceClaimIds, { title: 'Evidence behind this forecast' }));
}

export function render(store) {
  const d = store.data;
  const now = nowDate();
  const sigBox = h('div', null);
  const sel = h('select', { id: 'w-status' }, h('option', { value: '' }, 'Any'), WATCH_STATUSES.map((s) => h('option', { value: s }, s)));
  const live = h('p', { role: 'status', 'aria-live': 'polite', class: 'muted' });
  const apply = () => {
    const want = sel.value;
    const shown = d.watchSignals.filter((s) => !want || effectiveWatchStatus(s, now).status === want);
    clear(sigBox);
    sigBox.append(...(shown.length ? shown.map((s) => signalCard(store, s, now)) : [h('p', { class: 'state' }, 'No watch signals match this status.')]));
    live.textContent = `${shown.length} signal(s) shown.`;
  };
  sel.addEventListener('change', apply);

  const scores = d.forecasts.map((f) => scoreForecast(f, d.forecastRevisions, d.resolutions.find((r) => r.forecastId === f.id) ?? null));
  const cal = calibrationSummary(scores);

  const el = h('div', null,
    pageHeader('Forecasts & What to Watch', 'Resolvable forecasts with explicit deadlines, and neutral, evidence-linked things an ordinary person can check. A published snapshot, not live surveillance.', kindBadge('forecast')),
    h('div', { class: 'callout' }, h('strong', null, 'Not advice. '), 'Nothing here says whom to support or distrust, what conclusion to reach, or what anyone intends. Fact, scenario, forecast and watch suggestion are labelled separately.'),
    h('h2', { id: 'watch' }, 'What to Watch'),
    h('details', { open: true }, h('summary', null, 'Neutral questions to keep in mind'), ul(QUESTIONS)),
    h('div', { class: 'filters' }, h('div', { class: 'field' }, h('label', { for: 'w-status' }, 'Filter by status'), sel)), live,
    sigBox,
    h('h2', { id: 'forecasts' }, 'Forecasts'),
    h('p', { class: 'callout' }, h('strong', null, 'Calibration. '), cal.caution, ` Resolved and scored: ${cal.n}${cal.meanBrier == null ? '' : `; mean Brier ${cal.meanBrier.toFixed(3)}`}. Unresolved outcomes are never scored.`),
    d.forecasts.map((f) => forecastCard(store, f, now)));
  apply();
  return el;
}
