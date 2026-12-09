// Publication gate: decides which reviewed-store records may enter a published snapshot.
import { SENSITIVE_COLLECTIONS, COLLECTIONS } from '../../site/js/schemas/index.js';
import { validate } from '../../site/js/schemas/s.js';
import { REFS } from '../../site/js/lib/integrity.js';
import { contentHash } from './hash.js';
import { providerPublishGate } from './providers.js';
import { canPerform } from './access.js';

// The gate hash covers the record exactly as stored. Any later edit invalidates an earlier approval.
export async function approvalFor(collection, record, decisions) {
  const h = await contentHash(record);
  const forTarget = decisions.filter((d) => d.targetId === record.id && d.targetCollection === collection);
  const latest = forTarget.sort((a, b) => a.decidedAt.localeCompare(b.decidedAt)).at(-1);
  if (!latest) return { approved: false, reason: 'no review decision on file' };
  if (latest.decision !== 'approved') return { approved: false, reason: `latest review decision is "${latest.decision}"` };
  if (latest.targetContentHash !== h) return { approved: false, reason: 'record changed after approval (content hash mismatch); re-review required' };
  if (latest.reviewer.type !== 'human') return { approved: false, reason: 'approval was not made by a human' };
  const perm = canPerform({ ...latest.reviewer, roles: latest.reviewer.roles ?? ['reviewer'] }, 'review', { record });
  if (!perm.allowed) return { approved: false, reason: perm.reason };
  if (Date.parse(latest.decidedAt) < Date.parse(record.updatedAt)) return { approved: false, reason: 'decision predates the last update' };
  return { approved: true, decisionId: latest.id };
}

// Returns { published: {collection: record[]}, withheld: [{collection,id,reasons}] }
export async function applyPublicationGate(data, { now, extraBlockedIds = new Set() } = {}) {
  const decisions = data.reviewDecisions ?? [];
  const providers = new Map((data.providers ?? []).map((p) => [p.id, p]));
  const verdict = new Map(); // id -> { collection, record, reasons[] }

  for (const [collection, schema] of Object.entries(COLLECTIONS)) {
    if (collection === 'reviewDecisions') continue; // internal review log is published separately as a summary
    for (const rec of data[collection] ?? []) {
      const reasons = [];
      const v = validate(schema, rec);
      if (!v.ok) reasons.push(`schema invalid (${v.issues[0].path}: ${v.issues[0].message})`);
      if (rec.namespace !== 'real_world') reasons.push('not in the real_world namespace');
      if (extraBlockedIds.has(rec.id)) reasons.push('blocked by caller');
      if (collection === 'providers') {
        // The registry itself is public transparency metadata: published after schema validation, with its
        // verification state visible. Whether a provider's DATA may publish is decided by providerPublishGate.
      } else if (rec.dataClass === 'fixture') {
        if (rec.reviewStatus !== 'synthetic_fixture') reasons.push(`fixture is "${rec.reviewStatus}", not an accepted synthetic fixture`);
      } else {
        if (rec.reviewStatus !== 'approved') reasons.push(`live record is "${rec.reviewStatus}", not approved`);
        else {
          const ap = await approvalFor(collection, rec, decisions);
          if (!ap.approved) reasons.push(`approval invalid: ${ap.reason}`);
        }
        if (rec.author?.type === 'model' && rec.reviewStatus === 'approved') {
          const ap = await approvalFor(collection, rec, decisions);
          if (!ap.approved) reasons.push('model-authored record lacks a valid human approval');
        }
        // provider gate for source-derived evidence
        const provId = collection === 'sources' ? rec.providerId : null;
        if (provId) {
          const prov = providers.get(provId);
          if (!prov) reasons.push(`provider ${provId} not in registry`);
          else {
            const g = providerPublishGate(prov, now);
            if (!g.allowed) reasons.push(`provider ${provId} blocked: ${g.reasons.join('; ')}`);
          }
        }
      }
      verdict.set(rec.id, { collection, record: rec, reasons });
    }
  }

  // Dependency closure: a record cannot be published if something it cites is withheld.
  let changed = true;
  while (changed) {
    changed = false;
    for (const [name, label, get, targets] of REFS) {
      for (const rec of data[name] ?? []) {
        const me = verdict.get(rec.id);
        if (!me || me.reasons.length) continue;
        let ids = [];
        try { ids = [].concat(get(rec) ?? []).filter(Boolean); } catch { continue; }
        for (const id of ids) {
          const dep = verdict.get(id);
          if (dep && targets.includes(dep.collection) && dep.reasons.length) {
            me.reasons.push(`depends on withheld ${dep.collection} record ${id}`);
            changed = true;
            break;
          }
        }
      }
    }
  }

  const published = {};
  const withheld = [];
  for (const [id, v] of verdict) {
    if (v.reasons.length) withheld.push({ collection: v.collection, id, sensitive: SENSITIVE_COLLECTIONS.has(v.collection), reasons: v.reasons });
    else (published[v.collection] ??= []).push(v.record);
  }
  withheld.sort((a, b) => a.id.localeCompare(b.id));
  return { published, withheld };
}
