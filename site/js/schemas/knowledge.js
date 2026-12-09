// KnowledgeNode, KnowledgeEdge.
import { s } from './s.js';
import { rw, idList, actorRef } from './common.js';

export const NODE_KINDS = ['observed_event', 'game_achievement', 'mechanism', 'theory', 'analogy', 'evidence', 'caveat'];
export const EDGE_BASES = ['empirical', 'theoretical', 'simulated', 'editorial'];
export const RELATIONS = ['consistent_with', 'illustrates', 'may_resemble', 'is_an_instance_of', 'is_supported_by', 'is_qualified_by'];
export const RELATION_TEXT = {
  consistent_with: 'is consistent with', illustrates: 'illustrates', may_resemble: 'may resemble',
  is_an_instance_of: 'is an instance of', is_supported_by: 'is supported by', is_qualified_by: 'is qualified by',
};

export const KnowledgeNode = rw(
  {
    label: s.text(1, 200),
    kind: s.enum(NODE_KINDS),
    basis: s.enum(EDGE_BASES),
    summary: s.text(1, 800),
    claimIds: idList({ max: 10 }),
    simulationRunRef: s.nullable(s.id()), // plain string id of a GameRun; never embedded data
    suggestedReading: s.nullable(s.text(1, 300)),
    confidence: s.enum(['low', 'medium', 'high']),
    reviewer: s.nullable(actorRef()),
  },
  (v, p, i, fail) => {
    if (v.kind === 'game_achievement' && v.basis !== 'simulated') fail('basis', 'a game achievement node must be labelled simulated');
    if (v.basis === 'simulated' && v.kind !== 'game_achievement' && v.kind !== 'caveat') fail('basis', 'only game achievements (and caveats about them) may be simulated nodes');
    if (v.simulationRunRef && v.kind !== 'game_achievement') fail('simulationRunRef', 'only game_achievement nodes may reference a simulation run');
    if (v.basis === 'empirical' && v.claimIds.length === 0) fail('claimIds', 'empirical nodes require linked claims');
  },
);

export const KnowledgeEdge = rw(
  {
    fromId: s.id(),
    toId: s.id(),
    relation: s.enum(RELATIONS),
    basis: s.enum(EDGE_BASES),
    claimIds: idList({ max: 10 }),
    confidence: s.enum(['low', 'medium', 'high']),
    note: s.text(1, 500),
    reviewer: s.nullable(actorRef()),
  },
  (v, p, i, fail) => {
    if (v.basis === 'empirical' && v.claimIds.length === 0) fail('claimIds', 'empirical edges require linked claims');
    if (v.basis === 'empirical' && (v.relation === 'illustrates')) fail('relation', '"illustrates" is teaching language and cannot back an empirical edge');
  },
);
