// Knowledge tree rules.
import { RELATION_TEXT } from '../schemas/knowledge.js';

const RANK = { observed_event: 0, game_achievement: 0, mechanism: 1, theory: 2, analogy: 3, evidence: 4, caveat: 5 };
const SINKS = new Set(['evidence', 'caveat']);

export function validateEdge(edge, nodesById) {
  const problems = [];
  const from = nodesById.get(edge.fromId);
  const to = nodesById.get(edge.toId);
  if (!from || !to) return [`edge ${edge.id} references a missing node`];
  if (!SINKS.has(to.kind) && RANK[to.kind] <= RANK[from.kind]) problems.push(`edge ${edge.id}: ${from.kind} -> ${to.kind} runs against the chain event/achievement -> mechanism -> theory -> analogy -> evidence -> caveat`);
  const touchesSim = from.basis === 'simulated' || to.basis === 'simulated';
  if (touchesSim) {
    if (edge.basis === 'empirical') problems.push(`edge ${edge.id}: edges touching a simulated node cannot be empirical`);
    if (to.kind === 'evidence' || from.kind === 'evidence') problems.push(`edge ${edge.id}: a simulated node cannot support, or be supported by, real-world evidence`);
    if (to.kind === 'observed_event' || from.kind === 'observed_event') problems.push(`edge ${edge.id}: a simulated node cannot link directly to an observed real-world event`);
  }
  return problems;
}

// Only reviewed (or labelled synthetic) edges are shown as established knowledge.
export const isEstablished = (edge) => edge.reviewStatus === 'approved' || edge.reviewStatus === 'synthetic_fixture';

export const edgeSentence = (edge, nodesById) =>
  `${nodesById.get(edge.fromId)?.label ?? edge.fromId} ${RELATION_TEXT[edge.relation]} ${nodesById.get(edge.toId)?.label ?? edge.toId}`;
