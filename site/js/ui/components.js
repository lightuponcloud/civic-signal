// Shared presentational components. Every status carries a text label and a glyph (never colour alone).
import { h, fmtDate, fmtDateTime } from './dom.js';
import { claimsWithSources } from './data.js';
import { snapshotFreshness } from '../lib/evidence.js';

export const KINDS = {
  fact: ['FACT', '\u25A3', 'k-fact', 'Verified statement tied to a cited source'],
  interpretation: ['INTERPRETATION', '\u25C8', 'k-interp', 'Analytical reading of facts; not itself a fact'],
  causal_hypothesis: ['CAUSAL HYPOTHESIS', '\u25C7', 'k-causal', 'A proposed cause; not established'],
  candidate_pattern: ['CANDIDATE PATTERN', '\u25D0', 'k-pattern', 'Tentative game-theory lens; not a finding'],
  forecast: ['FORECAST', '\u25F7', 'k-forecast', 'Testable estimate about a defined future outcome; not a fact'],
  scenario: ['SCENARIO', '\u25CC', 'k-forecast', 'One possible outcome path; not a prediction'],
  recommendation_to_watch: ['WATCH SUGGESTION', '\u25C9', 'k-watch', 'Neutral thing to check; not advice on what to conclude'],
  simulation: ['SIMULATION', '\u25B2', 'k-sim', 'Teaching model with assumed numbers; not evidence'],
  fixture: ['SYNTHETIC FIXTURE', '\u25A1', 'k-fixture', 'Invented example; not a real record'],
};

export function kindBadge(kind) {
  const [label, glyph, cls, title] = KINDS[kind] ?? [kind.toUpperCase(), '\u25A1', 'k-fixture', ''];
  return h('span', { class: `badge ${cls}`, title }, h('span', { 'aria-hidden': 'true' }, glyph + ' '), label);
}

export function chip(text, tone = 'neutral', glyph = '\u25CF') {
  return h('span', { class: `chip chip-${tone}` }, h('span', { 'aria-hidden': 'true' }, glyph + ' '), text);
}

export const fixtureTag = (rec) => (rec.dataClass === 'fixture' ? kindBadge('fixture') : null);

const REVIEW_TEXT = {
  synthetic_fixture: ['Synthetic fixture - no real review', 'neutral'], approved: ['Human review approved', 'good'], pending_review: ['Pending human review', 'warn'],
  unreviewed: ['Unreviewed', 'warn'], changes_requested: ['Changes requested', 'warn'], rejected: ['Rejected', 'bad'],
};
export function reviewChip(status) {
  const [t, tone] = REVIEW_TEXT[status] ?? [status, 'neutral'];
  return chip(t, tone, '\u2316');
}

export function sourceLink(source) {
  const u = new URL(source.url);
  if (u.hostname.endsWith('.invalid')) return h('span', { class: 'fixture-url', title: 'Reserved .invalid host: a fixture reference, not a live link' }, `fixture reference: ${u.pathname.slice(1)}`);
  return h('a', { href: source.url, target: '_blank', rel: 'noopener noreferrer' }, 'open source');
}

// Provenance block: each claim with its kind, its sources, retrieval timestamp and the exact excerpt supported.
export function provenance(store, claimIds, { title = 'Evidence' } = {}) {
  const items = claimsWithSources(store, claimIds);
  if (!items.length) return h('p', { class: 'muted' }, 'No linked claims. Treat as not verified.');
  return h('details', { class: 'prov' },
    h('summary', null, `${title} (${items.length} claim${items.length === 1 ? '' : 's'})`),
    items.map(({ claim, sources }) => h('div', { class: 'claim' },
      h('p', null, kindBadge(claim.kind), ' ', claim.text),
      h('p', { class: 'muted small' }, `As of ${fmtDate(claim.asOf)}. Uncertainty: ${claim.uncertainty} Entailment check: ${claim.entailment}.`),
      sources.map(({ ref, source }) => h('blockquote', null,
        h('p', null, `"${ref.excerpt}"`),
        source
          ? h('footer', { class: 'small' }, `${source.publisher}, "${source.title}", published ${fmtDate(source.publishedAt)}, retrieved ${fmtDateTime(source.retrievedAt)} (${source.kind}). `, ref.locator ? `Locator: ${ref.locator}. ` : '', sourceLink(source))
          : h('footer', { class: 'small bad' }, `Missing source ${ref.sourceId}`))))));
}

export function pageHeader(title, lead, tag) {
  return h('header', { class: 'page-head' }, h('h1', { tabindex: '-1', id: 'page-title' }, title), tag, h('p', { class: 'lead' }, lead));
}

export function snapshotStrip(store, now) {
  const m = store.manifest;
  const f = snapshotFreshness(m.generatedAt, now, m.staleAfterDays);
  return h('div', { class: `strip ${f.stale ? 'strip-warn' : ''}`, role: 'status' },
    kindBadge(m.dataMode === 'synthetic_fixtures_only' ? 'fixture' : 'fact'),
    h('span', null, ` Snapshot ${m.snapshotId}, generated ${fmtDateTime(m.generatedAt)} (${f.ageDays} day(s) ago). `),
    f.stale ? chip(`STALE: older than ${f.staleAfterDays} days`, 'warn', '\u26A0') : chip('Within freshness window', 'neutral'),
    h('span', { class: 'small muted' }, ' A static snapshot, not live monitoring.'));
}

export function historyNote(store, id) {
  const hist = store.history[id];
  if (!hist || hist.versions.length < 2) return null;
  const corrections = store.data.corrections.filter((c) => c.targetId === id && c.status === 'published');
  return h('details', { class: 'history' },
    h('summary', null, `Corrected record (${hist.versions.length} versions kept)`),
    hist.versions.map((v) => h('p', { class: 'small' }, `v${v.version}${v.supersededBy ? ` (superseded by ${v.supersededBy})` : ' (current)'}: `, h('code', null, JSON.stringify(v.record ? pickChanged(v.record, corrections) : { correction: v.correctionId })))),
    corrections.map((c) => h('p', { class: 'small' }, `${fmtDate(c.resolvedAt)}: ${c.description} ${c.resolutionNote ?? ''}`)));
}
const pickChanged = (record, corrections) => Object.fromEntries(corrections.map((c) => [c.patch.field, record[c.patch.field]]));

export function stateBox(kind, message, detail) {
  return h('div', { class: `state state-${kind}`, role: kind === 'error' ? 'alert' : 'status' }, h('strong', null, message), detail ? h('p', null, detail) : null);
}
