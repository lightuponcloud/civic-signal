// Model-provider interface and role-separated workflow validation. Runs only in a trusted runner.
// Model output is a PROPOSAL: it is validated, then queued for human review. It never publishes itself.
import { lintLanguage } from '../../site/js/lib/language.js';

export const WORKFLOW_STAGES = [
  { id: 'source_verifier', purpose: 'Check that each claim is entailed by the cited source text.', sensitive: false },
  { id: 'public_action_analyst', purpose: 'Extract who did what, when, under what authority; separate proposal, vote, signature, implementation and outcome.', sensitive: true },
  { id: 'commitment_tracker', purpose: 'Compare a documented promise with measurable criteria and later official records, without inferring intent.', sensitive: true },
  { id: 'counterargument_reviewer', purpose: 'Look for missing context and credible contrary evidence.', sensitive: false },
  { id: 'impact_analyst', purpose: 'Separate observed outcomes from causal hypotheses; identify affected groups.', sensitive: true },
  { id: 'strategic_pattern_analyst', purpose: 'Propose candidate lenses from verified structured evidence with fit, disconfirming evidence and unknowns.', sensitive: true },
  { id: 'forecast_analyst', purpose: 'Draft resolvable scenarios and leading indicators from verified evidence.', sensitive: true },
  { id: 'public_explainer', purpose: 'Write neutral What to Watch items without adding claims absent from the evidence.', sensitive: true },
];

// Interface only. A concrete provider is configured in the runner; the browser never holds a model key.
export class ModelProvider {
  constructor(id) { this.id = id; }
  async complete() { throw new Error('ModelProvider.complete is not implemented'); }
}

// Used when no provider is configured: always abstains.
export class NullModelProvider extends ModelProvider {
  constructor() { super('null-provider'); }
  async complete({ stage }) { return { stage, claims: [], abstentionReason: 'No model provider is configured.' }; }
}

const STOP = new Set(['the', 'that', 'this', 'with', 'from', 'were', 'have', 'been', 'which', 'their', 'there', 'would', 'about', 'after', 'before']);
const tokens = (t) => new Set(t.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter((w) => w.length > 3 && !STOP.has(w)));
const norm = (t) => t.toLowerCase().replace(/\s+/g, ' ').trim();

// evidence: { sources: { [sourceId]: { retrievedText } } }
export function validateModelOutput(output, evidence) {
  const problems = [];
  if (!output || typeof output !== 'object' || !Array.isArray(output.claims)) return { accepted: false, route: 'reject', problems: ['output is not structured (missing claims array)'] };
  if (!WORKFLOW_STAGES.some((s) => s.id === output.stage)) problems.push(`unknown workflow stage "${output.stage}"`);
  if (output.claims.length === 0 && !output.abstentionReason) problems.push('empty output must carry an abstention reason');
  const seen = new Set();
  for (const c of output.claims) {
    const tag = c.claimId ?? '(no claimId)';
    if (!c.claimId) problems.push('claim without claimId');
    else if (seen.has(c.claimId)) problems.push(`${tag}: duplicate claimId`);
    seen.add(c.claimId);
    if (!c.text) problems.push(`${tag}: missing text`);
    if (!c.uncertainty) problems.push(`${tag}: missing uncertainty`);
    if (!Array.isArray(c.citations) || c.citations.length === 0) {
      if (!c.abstainReason) problems.push(`${tag}: no citation and no abstention reason`);
      continue;
    }
    for (const cit of c.citations) {
      const src = evidence.sources?.[cit.sourceId];
      if (!src) { problems.push(`${tag}: citation to a source that was not retrieved (${cit.sourceId})`); continue; }
      if (!cit.excerpt || !norm(src.retrievedText).includes(norm(cit.excerpt))) { problems.push(`${tag}: excerpt not found in retrieved text of ${cit.sourceId}`); continue; }
      const overlap = [...tokens(c.text)].filter((w) => tokens(cit.excerpt).has(w)).length;
      if (overlap < 2) problems.push(`${tag}: cited excerpt appears irrelevant to the claim text`);
    }
    for (const f of lintLanguage(c.text ?? '')) problems.push(`${tag}: language ${f.rule} ("${f.match}")`);
  }
  if (problems.length) return { accepted: false, route: 'queue_for_rework', problems };
  const sensitive = WORKFLOW_STAGES.find((s) => s.id === output.stage)?.sensitive;
  return { accepted: true, route: sensitive ? 'human_review_queue' : 'proposed_pending_review', problems: [] };
}

// Turn accepted output into a record shell that can never be self-approved.
export function asProposal(record, { providerId, stage, now }) {
  return { ...record, author: { id: `${providerId}:${stage}`, type: 'model' }, reviewStatus: 'pending_review', updatedAt: now };
}

export const buildReviewQueue = (data, sensitiveCollections) =>
  Object.entries(data).flatMap(([name, recs]) =>
    recs.filter((r) => ['pending_review', 'unreviewed', 'changes_requested'].includes(r.reviewStatus)).map((r) => ({ collection: name, id: r.id, reviewStatus: r.reviewStatus, authorType: r.author?.type, sensitive: sensitiveCollections.has(name) })));
