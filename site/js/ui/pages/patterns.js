import { h, fmtDate, fmtDateTime, ul, table } from '../dom.js';
import { chip, kindBadge, provenance, pageHeader, reviewChip, fixtureTag } from '../components.js';
import { PATTERN_LIBRARY, STATUS_LABEL, evaluatePattern } from '../../lib/patterns.js';

const TONE = { not_enough_evidence: 'neutral', weak_fit: 'neutral', candidate_pattern: 'warn', possible_fit: 'warn', reviewed_analytical_lens: 'good' };
const MET = { met: 'Met (cited)', not_met: 'Not met (cited)', unknown: 'Unknown' };
const TRI = { evidenced: 'Evidenced', not_evidenced: 'Not evidenced', unknown: 'Unknown' };
const REP = { repeats: 'Interaction repeats', expectedFutureInteraction: 'Future interaction expected', reputation: 'Reputation effects', retaliation: 'Retaliation', monitoring: 'Monitoring', enforcement: 'Enforcement', credibleCommitment: 'Credible commitment' };

function assessmentCard(store, a) {
  const lib = PATTERN_LIBRARY[a.pattern];
  const ev = evaluatePattern(a);
  const name = (ref) => store.by.entities.get(ref)?.label ?? store.by.officials.get(ref)?.name ?? ref;
  return h('article', { class: `card ${a.status === 'not_enough_evidence' ? 'incomplete' : ''}`, id: a.id },
    h('h3', null, `${lib.label}: ${STATUS_LABEL[a.status]}`), fixtureTag(a), ' ', kindBadge('candidate_pattern'),
    h('p', null, chip(STATUS_LABEL[a.status], TONE[a.status], '\u25D0'), ' ', reviewChip(a.reviewStatus)),
    h('p', null, a.headline),
    h('p', { class: 'callout' }, 'This is a candidate analytical lens. It is not a fact, a diagnosis, a moral judgment, or proof of anyone\'s motive.'),
    a.abstentionReason ? h('p', { class: 'state' }, h('strong', null, 'Abstaining: '), a.abstentionReason) : null,
    h('p', { class: 'small' }, lib.summary),
    h('h4', null, 'Rubric check'),
    h('p', null, ev.indicator.text),
    h('p', { class: 'small' }, `Evidence-supported ceiling for this lens: ${STATUS_LABEL[ev.ceiling]}. Required criteria: ${ev.required.met} met, ${ev.required.notMet} not met, ${ev.required.unknown} unknown of ${ev.required.total}.`),
    ul(ev.reasons),
    table('Criteria for this lens', ['Criterion', 'Required', 'Result', 'Basis', 'Linked claims'],
      ev.rows.map((r) => [r.text, r.required ? 'Yes' : 'No', MET[r.met], r.basis === 'sourced_fact' ? 'Sourced fact' : r.basis === 'analytical_estimate' ? 'Analytical estimate' : '-', r.claimIds.join(', ') || '-'])),
    h('h4', null, 'Actors and choices'),
    ul(a.choices.map((c) => `${name(c.actorRef)}: ${c.options.map((o) => `${o.label} [model label: ${o.modelLabel}; ${o.basis}]`).join('; ')}`)),
    h('p', { class: 'small muted' }, '"Cooperate" and "defect" are neutral model labels, not judgments. "Observed" choices appear in cited records; "inferred" options are the analyst\'s reading.'),
    a.incentives.length ? h('div', null, h('h4', null, 'Incentives (no numeric payoffs are invented)'), ul(a.incentives.map((i) => `${name(i.actorRef)} - ${i.description} [${i.basis === 'sourced_fact' ? 'sourced fact' : 'analytical estimate'}; ${i.timing}]`))) : null,
    a.ordinalPreferences.length ? h('p', { class: 'small' }, 'Ordinal preferences (best to worst; first letter is the actor\'s own action): ', a.ordinalPreferences.map((p) => `${name(p.actorRef)}: ${p.bestToWorst.join(' > ')} (${p.basis.replace('_', ' ')})`).join('; ')) : null,
    h('h4', null, 'Repetition, monitoring and enforcement'),
    ul(Object.entries(a.repetition).map(([k, v]) => `${REP[k]}: ${TRI[v.value]}. ${v.note}`)),
    h('h4', null, 'Constraints, information and power'),
    ul([...a.constraintsAndAuthority, ...a.informationByActor.map((i) => `${name(i.actorRef)}: ${i.note}`), `Power asymmetry: ${a.powerAsymmetry}`]),
    a.externalities.shortTermBenefitsTo.length || a.externalities.delayedCostsBorneBy.length ? h('p', null, `Externalities: short-term benefits to ${a.externalities.shortTermBenefitsTo.join('; ') || 'none noted'}; delayed or dispersed costs borne by ${a.externalities.delayedCostsBorneBy.join('; ') || 'none noted'}. ${a.externalities.note}`) : null,
    h('h4', null, 'What would weaken this lens, alternatives, and gaps'),
    h('dl', { class: 'kv' },
      h('dt', null, 'Evidence that would weaken the fit'), h('dd', null, a.weakeningEvidence.length ? ul(a.weakeningEvidence) : 'None listed.'),
      h('dt', null, 'Other plausible patterns'), h('dd', null, a.alternativePatterns.length ? ul(a.alternativePatterns.map((x) => `${PATTERN_LIBRARY[x.pattern].label}: ${x.why}`)) : 'None listed.'),
      h('dt', null, 'Missing facts'), h('dd', null, a.missingFacts.length ? ul(a.missingFacts) : 'None listed.'),
      h('dt', null, 'Counterevidence'), h('dd', null, a.counterevidence.length ? ul(a.counterevidence) : 'None listed.'),
      h('dt', null, 'Uncertainty'), h('dd', null, a.uncertainty),
      h('dt', null, 'Analyst / model version'), h('dd', null, `${a.analyst.id} (${a.analyst.type}) / ${a.modelVersion}`),
      h('dt', null, 'Assessed'), h('dd', null, fmtDateTime(a.assessedAt)),
      h('dt', null, 'Corrections'), h('dd', null, a.correctionHistoryNote)),
    provenance(store, [...new Set([...a.conditions.flatMap((c) => c.claimIds), ...a.evidenceClaimIds])], { title: 'Claims linked to this assessment' }));
}

export function render(store) {
  const d = store.data;
  return h('div', null,
    pageHeader('Strategic Patterns', 'Explainable, tentative game-theory lenses applied to evidence-backed cases. The product may abstain, and a lens that does not fit is shown as such.', kindBadge('candidate_pattern')),
    h('div', { class: 'callout' }, h('strong', null, 'Rules for this page. '), 'A lens is an analytical vocabulary, not a finding. "Defect" is a neutral model action. Not every disagreement is a Prisoner\'s Dilemma. Fit indicators count criteria supported by cited evidence; they are not probabilities. Teaching-game (Game Lab) outcomes are never used as evidence here.'),
    h('p', { class: 'callout' }, 'All cases below are synthetic teaching fixtures about fictional states. They include a possible fit, a weak fit, an abstention and two non-Prisoner\'s-Dilemma lenses.'),
    d.strategicCases.map((c) => h('section', { 'aria-labelledby': `sc-${c.id}`, class: 'panel' },
      h('h2', { id: `sc-${c.id}` }, c.title), fixtureTag(c), h('p', null, c.summary),
      h('p', { class: 'small' }, `Window: ${fmtDate(c.timeWindow.start)} to ${c.timeWindow.end ? fmtDate(c.timeWindow.end) : 'ongoing'}. Actors: ${c.actors.map((a) => `${a.label} (${a.evidencedRole})`).join('; ')}. Affected groups: ${c.affectedGroups.join('; ') || 'not specified'}.`),
      d.patternAssessments.filter((a) => a.caseId === c.id).map((a) => assessmentCard(store, a)),
      d.patternAssessments.some((a) => a.caseId === c.id) ? null : h('p', { class: 'state' }, 'No reviewed assessment is published for this case (a proposed one may be in the review queue).'))),
    h('h2', null, 'Pattern library'),
    h('p', { class: 'muted' }, 'Each lens lists criteria that must be supported by cited evidence before a stronger status is allowed.'),
    Object.entries(PATTERN_LIBRARY).map(([id, l]) => h('details', null, h('summary', null, l.label), h('p', null, l.summary), ul(l.conditions.map((c) => `${c.text}${c.required ? ' (required)' : ' (supporting)'}`)))));
}
