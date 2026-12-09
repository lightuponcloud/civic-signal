// SourceProvider (registry entry), Source (evidence document), Claim, ReviewDecision, Correction.
import { s } from './s.js';
import { rw, sourceRef, idList, actorRef, uncertainty } from './common.js';

export const PROVIDER_STATUSES = ['candidate', 'verified', 'enabled', 'paused', 'retired'];
export const ACCESS_MODES = ['api', 'bulk-file', 'manual-review', 'link-only'];
export const CHECK = ['verified', 'not_verified', 'no'];

// Registry entry. Distinguishes: data exists / accessible / processable / legally usable.
export const SourceProvider = rw(
  {
    version: s.text(1, 40),
    name: s.text(1, 200),
    category: s.enum(['treaty', 'conflict', 'indicator', 'legislative', 'news_discovery', 'trade', 'arms', 'national_portal', 'fixture']),
    classification: s.enum(['primary', 'secondary', 'discovery_only', 'synthetic_fixture']),
    publisher: s.text(1, 200),
    officialHomepage: s.nullable(s.url()),
    homepageVerified: s.boolean(),
    documentationUrl: s.nullable(s.url()), // null === "not verified"
    termsUrl: s.nullable(s.url()), // null === "not verified"
    apiOrDownloadUrl: s.nullable(s.url()), // null === "not verified"
    accessMethod: s.enum(ACCESS_MODES),
    providerStatus: s.enum(PROVIDER_STATUSES),
    coverage: s.object({ geographic: s.text(1, 300), language: s.text(1, 200), temporal: s.text(1, 200) }),
    granularityAndKeyFields: s.text(1, 500),
    updateCadence: s.text(1, 300),
    authQuotaCost: s.text(1, 500),
    credentialEnvVar: s.nullable(s.string({ pattern: /^[A-Z][A-Z0-9_]{2,60}$/ })), // NAME of a runner secret, never a value
    attributionRedistribution: s.text(1, 600),
    knownGapsAndBias: s.text(1, 600),
    permittedUses: s.array(s.text(1, 300), { max: 20 }),
    prohibitedUses: s.array(s.text(1, 300), { max: 20 }),
    checks: s.object({ dataExists: s.enum(CHECK), accessible: s.enum(CHECK), processable: s.enum(CHECK), legallyUsableInPublicAnalysis: s.enum(CHECK) }),
    redistribution: s.enum(['permitted', 'restricted', 'not_verified', 'prohibited']),
    publicDisplayAllowed: s.boolean(),
    termsChangedSinceReview: s.boolean(),
    verifiedOn: s.nullable(s.date()),
    lastReviewedOn: s.nullable(s.date()),
    owner: s.nullable(s.text(1, 100)),
    reviewer: s.nullable(s.text(1, 100)),
    leadNote: s.text(1, 1000),
  },
  (v, p, i, fail) => {
    if (v.providerStatus === 'enabled' || v.providerStatus === 'verified') {
      if (v.dataClass === 'live' && (!v.verifiedOn || !v.reviewer)) fail('verifiedOn', 'verified/enabled live providers need verifiedOn and reviewer');
    }
    if (v.classification === 'discovery_only' && v.publicDisplayAllowed) fail('publicDisplayAllowed', 'discovery-only providers cannot be displayed as verified records');
    if (v.credentialEnvVar === undefined) fail('credentialEnvVar', 'required');
  },
);

// Evidence document. Headlines are discovery signals only.
export const Source = rw(
  {
    providerId: s.id(),
    kind: s.enum(['primary', 'secondary', 'discovery_headline']),
    documentType: s.text(1, 100),
    publisher: s.text(1, 200),
    title: s.text(1, 400),
    publishedAt: s.date(),
    url: s.url(),
    retrievedAt: s.datetime(),
    language: s.text(2, 20),
    excerptTermsNote: s.text(1, 300),
  },
  (v, p, i, fail) => {
    if (v.dataClass === 'fixture' && !new URL(v.url).hostname.endsWith('.invalid')) fail('url', 'fixture sources must use the reserved .invalid TLD so they cannot be mistaken for live links');
    if (v.dataClass === 'live' && new URL(v.url).hostname.endsWith('.invalid')) fail('url', 'live sources cannot use .invalid URLs');
  },
);

export const CLAIM_KINDS = ['fact', 'interpretation', 'causal_hypothesis', 'forecast', 'recommendation_to_watch'];

export const Claim = rw(
  {
    kind: s.enum(CLAIM_KINDS),
    text: s.text(1, 1200),
    sourceRefs: s.array(sourceRef(), { max: 20 }),
    subjectIds: idList({ max: 30 }),
    asOf: s.date(),
    uncertainty: uncertainty(),
    entailment: s.enum(['verified', 'unverified', 'failed']),
    entailmentCheckedBy: s.nullable(actorRef()),
  },
  (v, p, i, fail) => {
    if (v.kind === 'fact' && v.sourceRefs.length === 0) fail('sourceRefs', 'a fact claim requires at least one source reference');
    if (v.kind === 'causal_hypothesis' && v.sourceRefs.length === 0) fail('sourceRefs', 'a causal hypothesis still needs the evidence it rests on');
    if (v.entailment === 'verified' && !v.entailmentCheckedBy) fail('entailmentCheckedBy', 'verified entailment needs a named checker');
  },
);

export const ReviewDecision = rw(
  {
    targetCollection: s.text(1, 60),
    targetId: s.id(),
    targetContentHash: s.string({ pattern: /^[0-9a-f]{64}$/, max: 64, min: 64 }),
    decision: s.enum(['approved', 'rejected', 'changes_requested']),
    reviewer: actorRef(),
    decidedAt: s.datetime(),
    rationale: s.text(1, 1500),
    checklist: s.array(s.text(1, 200), { max: 20 }),
  },
);

export const Correction = rw(
  {
    targetCollection: s.text(1, 60),
    targetId: s.id(),
    receivedAt: s.datetime(),
    receivedVia: s.text(1, 200),
    description: s.text(1, 2000),
    status: s.enum(['received', 'under_review', 'accepted', 'rejected', 'published']),
    patch: s.nullable(s.object({ field: s.text(1, 100), from: s.any(), to: s.any() })),
    reviewer: s.nullable(actorRef()),
    resolvedAt: s.nullable(s.datetime()),
    resolutionNote: s.nullable(s.text(1, 1500)),
  },
  (v, p, i, fail) => {
    if (v.status === 'published' && (!v.reviewer || !v.resolvedAt)) fail('reviewer', 'published corrections need reviewer and resolvedAt');
  },
);
