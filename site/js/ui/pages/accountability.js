import { h, fmtDate, ul } from '../dom.js';
import { chip, kindBadge, provenance, pageHeader, historyNote, reviewChip, fixtureTag, sourceLink } from '../components.js';

const ATTR_TEXT = {
  directly_documented_action: ['Directly documented action', 'The cited record shows this actor performing the action.'],
  documented_contribution: ['Documented contribution', 'The cited record shows involvement; it does not show the contribution decided the outcome.'],
  outcome_during_tenure: ['Outcome occurred during tenure', 'Timing only. This does not attribute the outcome to the official.'],
  unclear_contested: ['Unclear / contested', 'Sources disagree or do not settle responsibility.'],
};
const STATUS_TONE = {
  'not yet due': 'neutral', 'in progress': 'neutral', 'evidence of fulfillment': 'good', 'partially evidenced': 'warn',
  'record does not show fulfillment': 'warn', 'contradicted by cited record': 'bad', disputed: 'warn', 'unable to assess': 'neutral',
};

function actionCard(store, a, lvl = 4) {
  const [label, expl] = ATTR_TEXT[a.attributionCategory];
  const official = a.officialId ? store.by.officials.get(a.officialId) : null;
  return h('article', { class: 'card', id: a.id },
    h('h' + lvl, null, `${a.actionType.replace(/_/g, ' ')} - ${fmtDate(a.date)}`), fixtureTag(a), ' ', kindBadge('fact'),
    h('p', null, a.description),
    h('dl', { class: 'kv' },
      h('dt', null, 'Actor'), h('dd', null, official ? `${official.name}, ${official.publicRole}` : a.institution),
      h('dt', null, 'Authority'), h('dd', null, a.authority),
      h('dt', null, 'Attribution category'), h('dd', null, chip(label, 'neutral', '\u25C6'), ' ', expl),
      h('dt', null, 'Why this category'), h('dd', null, a.attributionRationale),
      h('dt', null, 'Counterevidence'), h('dd', null, a.counterevidence.length ? ul(a.counterevidence) : 'None identified in the sources checked.'),
      h('dt', null, 'Other relevant actors'), h('dd', null, a.otherRelevantActors.length ? ul(a.otherRelevantActors) : 'None listed.'),
      h('dt', null, 'Uncertainty'), h('dd', null, a.uncertainty),
      h('dt', null, 'Response / correction channel'), h('dd', null, a.correctionChannel)),
    historyNote(store, a.id), provenance(store, a.claimIds), reviewChip(a.reviewStatus));
}

function commitmentCard(store, c) {
  const official = store.by.officials.get(c.speakerOfficialId);
  const src = store.by.sources.get(c.sourceId);
  const assessments = store.data.commitmentAssessments.filter((a) => a.commitmentId === c.id);
  const actions = c.relatedActionIds.map((id) => store.by.actions.get(id)).filter(Boolean);
  return h('article', { class: 'card', id: c.id },
    h('h3', null, `Public commitment: ${c.statement.length > 70 ? c.statement.slice(0, 70) + '...' : c.statement}`), fixtureTag(c), ' ', kindBadge('fact'),
    h('blockquote', null, h('p', null, `"${c.statement}"`), h('footer', { class: 'small' }, `${official?.name ?? c.speakerOfficialId}, ${c.speakerRole}, ${fmtDate(c.statedOn)}. ${c.quotationContext} `, src ? sourceLink(src) : null)),
    h('dl', { class: 'kv' },
      h('dt', null, 'Scope'), h('dd', null, c.scope),
      h('dt', null, 'Stated deadline'), h('dd', null, c.deadline ? fmtDate(c.deadline) : 'None stated'),
      h('dt', null, 'Measurable criteria'), h('dd', null, ul(c.fulfillmentCriteria)),
      h('dt', null, 'Authority / dependency'), h('dd', null, c.authorityOrDependency)),
    assessments.map((a) => h('div', { class: 'assessment' },
      h('h4', null, 'Comparison with later records ', kindBadge('interpretation')),
      h('p', null, chip(a.status, STATUS_TONE[a.status] ?? 'neutral', '\u25C6'), ` as of ${fmtDate(a.asOf)}`, ' ', reviewChip(a.reviewStatus)),
      h('p', null, a.summary),
      h('dl', { class: 'kv' },
        h('dt', null, 'What was searched'), h('dd', null, a.searchScope),
        h('dt', null, 'Not found / missing'), h('dd', null, a.notFoundOrMissing.length ? ul(a.notFoundOrMissing) : 'Nothing listed.'),
        h('dt', null, 'Alternative explanations'), h('dd', null, a.alternativeExplanations.length ? ul(a.alternativeExplanations) : 'None listed.'),
        h('dt', null, 'Counterevidence'), h('dd', null, a.counterevidence.length ? ul(a.counterevidence) : 'None listed.'),
        h('dt', null, 'Responsible institution'), h('dd', null, a.responsibleInstitution),
        h('dt', null, 'Uncertainty'), h('dd', null, a.uncertainty),
        h('dt', null, 'Response channel'), h('dd', null, a.responseChannel),
        h('dt', null, 'Human review required'), h('dd', null, a.humanReviewRequired ? 'Yes' : 'No')),
      provenance(store, a.evidenceClaimIds, { title: 'Evidence used in the comparison' }))),
    actions.length ? h('details', null, h('summary', null, `Related documented actions (${actions.length})`), actions.map((a) => actionCard(store, a))) : null);
}

export function render(store) {
  const d = store.data;
  const leads = d.sources.filter((s) => s.kind === 'discovery_headline');
  const linked = new Set(d.commitments.flatMap((c) => c.relatedActionIds));
  const standalone = d.actions.filter((a) => !linked.has(a.id));
  return h('div', null,
    pageHeader('Accountability Ledger', 'Documented actions by public officials and institutions, and public commitments compared with later records. The comparisons report what the reviewed records show, not why anything happened.', kindBadge('fact')),
    h('div', { class: 'callout' }, h('strong', null, 'How to read this page. '), 'A mismatch between a statement and later records is reported as a comparison with the sources checked. It is not described as deception and does not show intent. Not finding a record in a limited source set does not mean something did not happen.'),
    h('h2', null, 'Public commitments and comparisons'),
    d.commitments.length ? d.commitments.map((c) => commitmentCard(store, c)) : h('p', { class: 'state' }, 'No commitments are published in this snapshot.'),
    h('h2', null, 'Other documented actions and outcomes'),
    standalone.length ? standalone.map((a) => actionCard(store, a, 3)) : h('p', { class: 'muted' }, 'All published actions are shown under a commitment above.'),
    h('h2', null, 'Discovery leads (unverified)'),
    h('p', { class: 'muted' }, 'Headlines are discovery signals only. They are never used to support attribution or forecasts. Nothing below is verified.'),
    leads.length ? ul(leads.map((s) => `${s.publisher}: "${s.title}" (${fmtDate(s.publishedAt)}) - unverified lead; underlying article not assessed.`)) : h('p', null, 'No leads in this snapshot.'));
}
