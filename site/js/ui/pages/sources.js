import { h, fmtDate, fmtDateTime, ul, table } from '../dom.js';
import { chip, kindBadge, pageHeader } from '../components.js';

const STATE_TEXT = {
  fixture_only: ['Fixture only (synthetic)', 'warn', '\u25A1'], publishing: ['Publishing reviewed snapshots', 'good', '\u25CF'], enabled_no_snapshot: ['Enabled, no snapshot yet', 'warn', '\u25CB'],
  candidate_not_verified: ['Candidate - not verified, not publishing', 'neutral', '\u25CB'], blocked: ['Blocked', 'bad', '\u2715'], paused: ['Paused', 'warn', '\u23F8'], retired: ['Retired', 'neutral', '\u25CB'],
};
const CHECKS = { verified: 'verified', not_verified: 'not verified', no: 'no' };

export function render(store) {
  const m = store.manifest;
  const d = store.data;
  return h('div', null,
    pageHeader('Sources & Coverage', 'The source registry, what is and is not live, the coverage manifest, withheld records, the review queue and the correction log. Generated from provider state and snapshots; nothing here is hard-coded as a coverage claim.', kindBadge('fact')),
    h('div', { class: 'callout callout-coverage' }, h('strong', null, 'Coverage statement. '), m.coverage.statement),
    h('h2', null, 'Snapshot'),
    h('dl', { class: 'kv' },
      h('dt', null, 'Snapshot id'), h('dd', null, m.snapshotId), h('dt', null, 'Generated'), h('dd', null, fmtDateTime(m.generatedAt)),
      h('dt', null, 'Snapshot date'), h('dd', null, fmtDate(m.snapshotDate)), h('dt', null, 'Data mode'), h('dd', null, m.dataMode.replace(/_/g, ' ')),
      h('dt', null, 'Scope'), h('dd', null, m.scopeStatement), h('dt', null, 'Content hash'), h('dd', null, h('code', null, m.contentHash)),
      h('dt', null, 'Live providers publishing'), h('dd', null, String(m.coverage.liveProviderCount))),
    h('h2', null, 'Source registry'),
    h('p', { class: 'muted' }, 'Every real provider below is a lead from the project owner\'s research summary dated 2026-12-08. None has been verified against official documentation, methodology and terms. A provider with unresolved terms, expired verification, missing credentials or uncertain coverage cannot publish.'),
    table('Provider states', ['Provider', 'Class', 'Access mode', 'Status', 'Effective state', 'Why it cannot publish'],
      m.coverage.providers.map((p) => [p.name, p.classification.replace('_', ' '), p.accessMethod, p.providerStatus, chip(...STATE_TEXT[p.state]), p.blockers.length ? ul(p.blockers.slice(0, 4)) : 'No blockers'])),
    d.providers.map((p) => h('details', { class: 'card' },
      h('summary', null, p.name),
      h('dl', { class: 'kv' },
        h('dt', null, 'Publisher'), h('dd', null, p.publisher), h('dt', null, 'Homepage'), h('dd', null, p.officialHomepage ? `${p.officialHomepage} (${p.homepageVerified ? 'verified' : 'lead, not verified'})` : 'none'),
        h('dt', null, 'Documentation / terms / API URL'), h('dd', null, `${p.documentationUrl ?? 'not verified'} / ${p.termsUrl ?? 'not verified'} / ${p.apiOrDownloadUrl ?? 'not verified'}`),
        h('dt', null, 'Data exists / accessible / processable / legally usable'), h('dd', null, `${CHECKS[p.checks.dataExists]} / ${CHECKS[p.checks.accessible]} / ${CHECKS[p.checks.processable]} / ${CHECKS[p.checks.legallyUsableInPublicAnalysis]}`),
        h('dt', null, 'Coverage'), h('dd', null, `${p.coverage.geographic}; ${p.coverage.language}; ${p.coverage.temporal}`),
        h('dt', null, 'Auth / quota / cost'), h('dd', null, `${p.authQuotaCost}${p.credentialEnvVar ? ` Credential: runner secret ${p.credentialEnvVar} (never in the browser).` : ''}`),
        h('dt', null, 'Redistribution'), h('dd', null, `${p.redistribution}. ${p.attributionRedistribution}`),
        h('dt', null, 'Known gaps and bias'), h('dd', null, p.knownGapsAndBias),
        h('dt', null, 'Permitted / prohibited uses'), h('dd', null, `${p.permittedUses.join('; ') || 'none verified'} / ${p.prohibitedUses.join('; ') || 'none listed'}`),
        h('dt', null, 'Verified on / last reviewed / owner / reviewer'), h('dd', null, `${p.verifiedOn ?? 'never'} / ${p.lastReviewedOn ?? 'never'} / ${p.owner ?? 'unassigned'} / ${p.reviewer ?? 'unassigned'}`),
        h('dt', null, 'Lead note'), h('dd', null, p.leadNote)))),
    h('h2', null, 'Known exclusions'), ul(m.coverage.exclusions),
    h('h2', null, 'Withheld from publication'),
    m.withheld.length ? table('Records that did not pass the publication gate', ['Collection', 'Record', 'Sensitive', 'Reasons'], m.withheld.map((w) => [w.collection, w.id, w.sensitive ? 'Yes' : 'No', ul(w.reasons)])) : h('p', null, 'Nothing withheld.'),
    h('h2', null, 'Review queue'),
    m.reviewQueue.length ? table('Awaiting human review (not published)', ['Collection', 'Record', 'Status', 'Author type'], m.reviewQueue.map((q) => [q.collection, q.id, q.reviewStatus, q.authorType ?? 'unknown'])) : h('p', null, 'Queue empty.'),
    h('h2', null, 'Corrections'),
    d.corrections.length ? ul(d.corrections.map((c) => `${c.id} (${c.status}) on ${c.targetCollection}/${c.targetId}: ${c.description} ${c.resolutionNote ?? ''}`)) : h('p', null, 'No corrections recorded.'),
    h('p', { class: 'small muted' }, 'Corrections never erase the earlier published version; prior versions are kept in history.json and in the repository history.'),
    h('h2', null, 'Record counts and validation'),
    table('Published records by collection', ['Collection', 'Records', 'Hash'], Object.entries(m.collections).map(([k, v]) => [k, String(v.count), v.hash.slice(0, 16)])),
    store.rejected.length ? h('p', { class: 'state state-error', role: 'alert' }, `${store.rejected.length} record(s) failed browser-side validation and were not shown: ${store.rejected.slice(0, 5).map((r) => `${r.collection}/${r.id}`).join(', ')}`) : h('p', null, 'All published records re-validated in this browser.'));
}
