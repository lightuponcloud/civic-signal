import { h, ul } from '../dom.js';
import { chip, kindBadge, pageHeader, fixtureTag, provenance } from '../components.js';
import { isEstablished, edgeSentence } from '../../lib/knowledge.js';
import { RELATION_TEXT } from '../../schemas/knowledge.js';

const BASIS = { empirical: ['EMPIRICAL', '\u25A3', 'good'], theoretical: ['THEORETICAL', '\u25C7', 'neutral'], simulated: ['SIMULATED', '\u25B2', 'sim'], editorial: ['EDITORIAL', '\u270E', 'warn'] };
const basisChip = (b) => chip(BASIS[b][0], BASIS[b][2], BASIS[b][1]);
const KIND_LABEL = { observed_event: 'Observed event', game_achievement: 'Game achievement (simulated)', mechanism: 'Mechanism', theory: 'Theory / concept', analogy: 'Real-world analogy', evidence: 'Supporting evidence', caveat: 'Caveat / alternative' };

function branch(store, node, edges, nodes, seen) {
  const out = edges.filter((e) => e.fromId === node.id);
  return h('li', { class: `kn kn-${node.basis}` },
    h('div', null, basisChip(node.basis), ' ', h('strong', null, node.label), ` - ${KIND_LABEL[node.kind]}; confidence ${node.confidence}`),
    h('p', { class: 'small' }, node.summary, node.suggestedReading ? ` Suggested reading: ${node.suggestedReading}` : ''),
    node.claimIds.length ? provenance(store, node.claimIds, { title: 'Node evidence' }) : null,
    out.length ? h('ul', { class: 'tree' }, out.map((e) => {
      const to = nodes.get(e.toId);
      if (!to || seen.has(`${e.id}`)) return null;
      seen.add(e.id);
      return h('li', { class: 'edge' },
        h('div', { class: 'edge-label' }, basisChip(e.basis), ` ${RELATION_TEXT[e.relation]} (confidence ${e.confidence})`),
        h('p', { class: 'small' }, e.note, e.claimIds.length ? ` Claims: ${e.claimIds.join(', ')}.` : ''),
        h('ul', { class: 'tree' }, branch(store, to, edges, nodes, seen)));
    })) : null);
}

export function render(store) {
  const d = store.data;
  const nodes = store.by.knowledgeNodes;
  const established = d.knowledgeEdges.filter(isEstablished);
  const roots = d.knowledgeNodes.filter((n) => !established.some((e) => e.toId === n.id) && established.some((e) => e.fromId === n.id));
  const realRoots = roots.filter((n) => n.basis !== 'simulated');
  const simRoots = roots.filter((n) => n.basis === 'simulated');
  const seen = new Set();
  const queued = store.manifest.reviewQueue.filter((q) => q.collection === 'knowledgeEdges' || q.collection === 'knowledgeNodes');
  return h('div', null,
    pageHeader('Knowledge Tree', 'How an observed event or a game achievement connects to a mechanism, a theory, a real-world analogy, supporting evidence and caveats. Every link is labelled empirical, theoretical, simulated or editorial.', kindBadge('interpretation')),
    h('div', { class: 'callout' }, 'Only reviewed (or clearly labelled synthetic) links appear as established. Wording such as "is consistent with", "illustrates" and "may resemble" is deliberate. Links proposed by a model stay in the review queue.'),
    h('h2', null, 'Real-world branch'),
    h('ul', { class: 'tree', 'aria-label': 'Real-world knowledge tree' }, realRoots.map((n) => branch(store, n, established, nodes, seen))),
    h('h2', null, 'Simulated branch (Game Lab teaching illustration)'),
    h('div', { class: 'sim-zone' }, h('p', { class: 'small' }, 'A game achievement may be linked to a theory as a teaching illustration. It never links to real-world evidence, and its edges can never be empirical.'),
      h('ul', { class: 'tree', 'aria-label': 'Simulated knowledge tree' }, simRoots.map((n) => branch(store, n, established, nodes, seen)))),
    h('h2', null, 'All established links'),
    ul(established.map((e) => h('span', null, basisChip(e.basis), ' ', edgeSentence(e, nodes), '.'))),
    h('h2', null, 'Proposed, not yet established'),
    queued.length ? ul(queued.map((q) => `${q.collection}/${q.id}: ${q.reviewStatus} (${q.authorType ?? 'unknown'} author) - not shown as knowledge until reviewed.`)) : h('p', null, 'None queued.'));
}
