import { h, fmtDate, ul, table, clear } from '../dom.js';
import { chip, kindBadge, pageHeader, reviewChip, fixtureTag, sourceLink } from '../components.js';
import { filterAgreements, GAP_WORDING } from '../../lib/agreements.js';
import { groupConflictsByDataset } from '../../lib/entities.js';
import { TOPICS, AGREEMENT_STATUSES } from '../../schemas/agreements.js';

const STATUS_LABEL = { signed: 'Signed', ratified: 'Ratified / accession recorded', in_force: 'In force', suspended: 'Suspended', expired_terminated: 'Expired / terminated', withdrawn: 'Withdrawn', not_yet_in_force: 'Not yet in force', uncertain: 'Uncertain' };
const STATUS_TONE = { in_force: 'good', suspended: 'warn', uncertain: 'warn', expired_terminated: 'neutral', withdrawn: 'neutral', signed: 'neutral', ratified: 'neutral', not_yet_in_force: 'neutral' };
const topicLabel = (t) => t.replace(/_/g, ' ');
const PARTY_TEXT = { signed: 'signed (not recorded as bound)', ratified: 'ratified', acceded: 'acceded', withdrawn: 'withdrawn', unknown: 'unknown' };
const RESULT_TONE = { qualifying_agreement_found: 'good', no_qualifying_agreement_found_in_covered_sources: 'warn', coverage_incomplete: 'incomplete', not_evaluated_no_documented_conflict: 'neutral', confirmed_absence: 'warn' };

function agreementCard(store, a) {
  const name = (id) => store.by.entities.get(id)?.label ?? id;
  return h('article', { class: 'card', id: a.id },
    h('h3', null, a.title), fixtureTag(a), ' ', kindBadge('fact'),
    h('p', null, chip(STATUS_LABEL[a.status], STATUS_TONE[a.status] ?? 'neutral', '\u25C6'), ` ${a.form}, topic: ${topicLabel(a.topic)} `, reviewChip(a.reviewStatus)),
    h('p', null, a.scope),
    table('Parties (each party status is recorded separately from the agreement status)', ['Party', 'Role', 'Party status', 'Signed', 'Ratified / acceded'],
      a.parties.map((p) => [name(p.entityId), p.role, PARTY_TEXT[p.partyStatus], fmtDate(p.signedOn), p.ratifiedOrAccededOn ? fmtDate(p.ratifiedOrAccededOn) : 'not recorded'])),
    h('h4', null, 'Status history'),
    h('ol', { class: 'timeline' }, a.statusHistory.map((s) => h('li', null, `${fmtDate(s.date)}: ${STATUS_LABEL[s.status]} (source ${s.sourceId})`))),
    h('p', { class: 'small' }, `Depositary / responsible organisation: ${a.depositaryOrResponsibleOrg ?? 'not recorded'}. Retrieved ${fmtDate(a.retrievedAt)}. ${a.verificationNote}`),
    a.obligations.length ? h('div', null, h('h4', null, 'Obligations'), ul(a.obligations.map((o) => `${o.text} [${o.extraction === 'machine_unverified' ? 'machine-extracted, UNVERIFIED' : 'reviewed'}; ${o.locator}]`))) : null,
    h('p', { class: 'small' }, 'Status source: ', (() => { const s = store.by.sources.get(a.statusProvenanceSourceId); return s ? h('span', null, `${s.publisher}, "${s.title}" `, sourceLink(s)) : 'missing'; })()));
}

function gapCard(store, g) {
  const name = (id) => store.by.entities.get(id)?.label ?? id;
  const incomplete = g.result === 'coverage_incomplete';
  return h('article', { class: `card ${incomplete ? 'incomplete' : ''}`, id: g.id },
    h('h3', null, `${name(g.entityA)} and ${name(g.entityB)}: ${topicLabel(g.topic)}`), fixtureTag(g), ' ', kindBadge('interpretation'),
    h('p', null, chip(GAP_WORDING[g.result], RESULT_TONE[g.result], incomplete ? '\u2591' : '\u25C6'), ' ', reviewChip(g.reviewStatus)),
    h('p', null, g.explanation),
    h('dl', { class: 'kv' },
      h('dt', null, 'Why this pair was checked'), h('dd', null, g.conflictRecordIds.length ? `Documented conflict in dataset ${g.conflictDatasetId} (${g.conflictWindow.start} to ${g.conflictWindow.end}): ${g.conflictRecordIds.join(', ')}` : `No documented conflict in ${g.conflictDatasetId} for the window.`),
      h('dt', null, 'Sources covered'), h('dd', null, g.coveredProviderIds.join(', ') || 'none'),
      h('dt', null, 'Snapshot date / last checked'), h('dd', null, `${fmtDate(g.snapshotDate)} / ${fmtDate(g.lastChecked)}`),
      h('dt', null, 'Status confidence'), h('dd', null, g.statusConfidence),
      h('dt', null, 'Qualifying agreements'), h('dd', null, g.qualifyingAgreementIds.join(', ') || 'none found in covered sources'),
      h('dt', null, 'Near misses and notes'), h('dd', null, g.nearMissNotes.length ? ul(g.nearMissNotes) : 'None.'),
      h('dt', null, 'Search limitations'), h('dd', null, ul(g.searchLimitations))));
}

export function render(store) {
  const d = store.data;
  const entities = d.entities.slice().sort((a, b) => a.label.localeCompare(b.label));
  const sel = (id, label, options) => h('div', { class: 'field' }, h('label', { for: id }, label), h('select', { id }, h('option', { value: '' }, 'Any'), options.map(([v, t]) => h('option', { value: v }, t))));
  const form = h('form', { class: 'filters', 'aria-label': 'Filter agreements and gap checks', onsubmit: (e) => e.preventDefault() },
    sel('f-a', 'Country or entity', entities.map((e) => [e.id, e.label])), sel('f-b', 'Second country or entity (pair)', entities.map((e) => [e.id, e.label])),
    sel('f-topic', 'Topic', TOPICS.map((t) => [t, topicLabel(t)])), sel('f-status', 'Agreement status', AGREEMENT_STATUSES.map((s) => [s, STATUS_LABEL[s]])),
    h('div', { class: 'field' }, h('label', { for: 'f-from' }, 'Signed or effective from (year)'), h('input', { id: 'f-from', type: 'number', min: '1900', max: '2100', inputmode: 'numeric' })),
    h('div', { class: 'field' }, h('label', { for: 'f-to' }, 'to (year)'), h('input', { id: 'f-to', type: 'number', min: '1900', max: '2100', inputmode: 'numeric' })),
    h('button', { type: 'reset' }, 'Reset filters'));
  const live = h('p', { role: 'status', 'aria-live': 'polite', class: 'muted' });
  const agrBox = h('div', null);
  const gapBox = h('div', null);

  function apply() {
    const v = (id) => form.querySelector(id).value;
    const a = v('#f-a'); const b = v('#f-b'); const topic = v('#f-topic'); const status = v('#f-status');
    const from = v('#f-from') ? `${v('#f-from')}-01-01` : null; const to = v('#f-to') ? `${v('#f-to')}-12-31` : null;
    const ags = filterAgreements(d.agreements, { entityId: a && !b ? a : null, entityPair: a && b ? [a, b] : null, topic, status, from, to });
    const gaps = d.coverageAssessments.filter((g) => (!a || [g.entityA, g.entityB].includes(a)) && (!b || [g.entityA, g.entityB].includes(b)) && (!topic || g.topic === topic));
    clear(agrBox); clear(gapBox);
    agrBox.append(...(ags.length ? ags.map((x) => agreementCard(store, x)) : [h('p', { class: 'state' }, 'No agreement record in this snapshot matches these filters. That reflects the covered sources only.')]));
    gapBox.append(...(gaps.length ? gaps.map((x) => gapCard(store, x)) : [h('p', { class: 'state' }, 'No gap check is configured for this filter.')]));
    live.textContent = `${ags.length} agreement record(s) and ${gaps.length} gap check(s) shown.`;
  }
  form.addEventListener('change', apply); form.addEventListener('input', apply); form.addEventListener('reset', () => setTimeout(apply));

  const groups = groupConflictsByDataset(d.conflicts);
  const name = (id) => store.by.entities.get(id)?.label ?? id;
  const el = h('div', null,
    pageHeader('Agreements & Coverage', 'Agreement records, their status and parties, and carefully scoped possible gaps for country pairs with a documented conflict history in a named dataset.', kindBadge('fact')),
    h('div', { class: 'callout callout-coverage', role: 'note' }, h('strong', null, 'Source coverage. '), store.manifest.coverage.statement),
    h('p', { class: 'muted' }, 'Coverage is incomplete by design. There is no completeness map: "no qualifying agreement found in covered sources" is the strongest statement the gap check makes, and "confirmed absence" requires an authoritative source that says so explicitly.'),
    h('h2', null, 'Filter'), form, live,
    h('h2', null, 'Agreement records'), agrBox,
    h('h2', null, 'Potential agreement gaps'), h('p', { class: 'muted' }, 'A potential gap means: within the displayed source coverage, no qualifying, verified, currently in-force agreement was found for this pair and topic. It does not prove that none exists.'), gapBox,
    h('h2', null, 'Conflict history (documented, time-bounded, per dataset)'),
    h('p', { class: 'muted' }, 'Datasets use different definitions and thresholds. Counts from different datasets are never added together or ranked, and no country is labelled inherently conflict-prone.'),
    groups.map((g) => h('article', { class: 'card' },
      h('h3', null, `Dataset ${g.datasetId}, release ${g.release}`), h('p', null, g.definition), h('p', { class: 'small' }, `Threshold: ${g.threshold}. Inclusion: ${g.inclusionCriteria}`),
      table(`Records in ${g.datasetId}`, ['Record', 'Period', 'Actors as labelled by the source', 'Count (this dataset only)', 'Uncertainty'],
        g.records.map((r) => [r.id, `${fmtDate(r.periodStart)} to ${r.periodEnd ? fmtDate(r.periodEnd) : 'ongoing'}`, r.sourceActors.map((a) => `${a.originalLabel} [${a.originalId}]`).join('; '), `${r.eventOrBattleDeathCount ?? 'n/a'} ${r.countUnit ?? ''}`, r.uncertainty])))),
    h('h2', null, 'Entity crosswalk (original IDs and labels are preserved)'),
    table('Crosswalk from source actor IDs to country/entity IDs', ['Dataset', 'Original ID and label', 'Mapped entity', 'Valid', 'Status', 'Confidence', 'Rationale'],
      d.crosswalks.map((c) => [`${c.sourceDataset} (${c.datasetRelease})`, `${c.originalId}: ${c.originalLabel}`, c.entityId ? name(c.entityId) : 'unresolved', `${c.validFrom ?? 'open'} to ${c.validTo ?? 'open'}`, chip(c.mappingStatus, c.mappingStatus === 'mapped' ? 'good' : 'warn', '\u25C6'), c.confidence, c.rationale])),
    h('h2', null, 'Entities, aliases and succession'),
    table('Entities', ['Entity', 'Kind', 'ISO-style code', 'Valid', 'Aliases', 'Succession notes'],
      d.entities.map((e) => [e.label, e.kind.replace('_', ' '), e.iso3 ?? 'none', `${e.validFrom ?? '?'} to ${e.validTo ?? 'present'}`, e.aliases.join(', '), [e.successionNote, e.recognitionNote].filter(Boolean).join(' ')])),
    h('p', { class: 'small muted' }, 'Fixture codes use the ISO 3166 user-assigned range (XAA-XZZ) so they cannot be mistaken for real countries. Historical entities are never silently equated with present-day states.'));
  apply();
  return el;
}
