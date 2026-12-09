// Shared schema pieces for REAL-WORLD records (namespace "real_world").
// Simulation records live in ../game/schema.js with namespace "simulation" and are never mixed in.
import { s } from './s.js';

export const SCHEMA_VERSION = '1.0.0';

export const DATA_CLASSES = ['fixture', 'live'];
export const REVIEW_STATUSES = ['synthetic_fixture', 'unreviewed', 'pending_review', 'approved', 'changes_requested', 'rejected'];
export const ACTOR_TYPES = ['human', 'model', 'automation'];

export const actorRef = () => s.object({ id: s.id(), type: s.enum(ACTOR_TYPES) });

// A short, permitted excerpt supporting one claim. Excerpts are capped to encourage links and short quotations.
export const sourceRef = () =>
  s.object({
    sourceId: s.id(),
    excerpt: s.text(1, 300),
    locator: s.opt(s.text(1, 200)),
  });

const baseShape = () => ({
  id: s.id(),
  schemaVersion: s.literal(SCHEMA_VERSION),
  namespace: s.literal('real_world'),
  dataClass: s.enum(DATA_CLASSES),
  createdAt: s.datetime(),
  updatedAt: s.datetime(),
  reviewStatus: s.enum(REVIEW_STATUSES),
  author: actorRef(),
  provenanceSourceIds: s.array(s.id(), { max: 100 }),
});

// Real-world record builder: base fields + entity fields + shared and entity-specific rules.
export function rw(shape, refine) {
  return s.object({ ...baseShape(), ...shape }, (v, p, issues, fail) => {
    if (v.dataClass === 'live' && v.reviewStatus === 'synthetic_fixture') fail('reviewStatus', 'live records cannot use the synthetic_fixture review status');
    if (v.dataClass === 'fixture' && v.reviewStatus === 'approved') fail('reviewStatus', 'fixture records are never "approved" as real findings');
    if (Date.parse(v.updatedAt) < Date.parse(v.createdAt)) fail('updatedAt', 'updatedAt precedes createdAt');
    if (refine) refine(v, p, issues, fail);
  });
}

export const uncertainty = () => s.text(1, 1000);
export const idList = (opts) => s.array(s.id(), opts);
