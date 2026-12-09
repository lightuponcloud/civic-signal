// StrategicCase, PatternAssessment, PatternEvidence.
// NOTE: there is intentionally NO numeric payoff field. Payoffs are described qualitatively or as ordinal
// orderings, each labelled as a sourced fact or an analytical estimate. Unknown keys are rejected.
import { s } from './s.js';
import { rw, idList, uncertainty, actorRef } from './common.js';

export const PATTERN_IDS = [
  'prisoners_dilemma', 'repeated_prisoners_dilemma', 'public_goods_free_rider', 'coordination_assurance',
  'chicken_brinkmanship', 'repeated_game_dynamics', 'principal_agent', 'information_isolation',
  'externality', 'credible_commitment',
];
export const FIT_STATUSES = ['not_enough_evidence', 'weak_fit', 'candidate_pattern', 'possible_fit', 'reviewed_analytical_lens'];
export const OUTCOMES = ['CC', 'CD', 'DC', 'DD']; // first letter = this actor's model action, second = the other actor's

export const StrategicCase = rw({
  title: s.text(1, 200),
  summary: s.text(1, 1000),
  timeWindow: s.object({ start: s.date(), end: s.nullable(s.date()) }),
  actors: s.array(s.object({ ref: s.id(), label: s.text(1, 200), evidencedRole: s.text(1, 300), claimIds: idList({ min: 1, max: 10 }) }), { min: 1, max: 12 }),
  affectedGroups: s.array(s.text(1, 200), { max: 12 }),
  claimIds: idList({ min: 1, max: 40 }),
  syntheticTeachingCase: s.boolean(),
});

const basis = () => s.enum(['sourced_fact', 'analytical_estimate']);

export const PatternEvidence = rw({
  assessmentId: s.id(),
  claimId: s.id(),
  role: s.enum(['supports', 'weakens', 'context']),
  basis: basis(),
  note: s.text(1, 500),
});

const condition = () => s.object({
  conditionId: s.text(1, 80),
  met: s.enum(['met', 'not_met', 'unknown']),
  basis: basis(),
  claimIds: idList({ max: 10 }),
  note: s.text(1, 600),
});

const triState = () => s.object({ value: s.enum(['evidenced', 'not_evidenced', 'unknown']), claimIds: idList({ max: 10 }), note: s.text(1, 400) });

export const PatternAssessment = rw(
  {
    caseId: s.id(),
    pattern: s.enum(PATTERN_IDS),
    status: s.enum(FIT_STATUSES),
    headline: s.text(1, 300),
    timeWindow: s.object({ start: s.date(), end: s.nullable(s.date()) }),
    actors: s.array(s.object({ ref: s.id(), evidencedRole: s.text(1, 300) }), { min: 1, max: 12 }),
    affectedGroups: s.array(s.text(1, 200), { max: 12 }),
    choices: s.array(
      s.object({
        actorRef: s.id(),
        options: s.array(s.object({ label: s.text(1, 200), modelLabel: s.enum(['cooperate', 'defect', 'other']), basis: s.enum(['observed', 'inferred']), claimIds: idList({ max: 10 }) }), { min: 1, max: 8 }),
      }),
      { min: 1, max: 12 },
    ),
    incentives: s.array(s.object({ actorRef: s.id(), description: s.text(1, 600), basis: basis(), claimIds: idList({ max: 10 }), timing: s.text(1, 200) }), { max: 30 }),
    // Ordinal preferences only (best -> worst). No cardinal payoffs.
    ordinalPreferences: s.array(s.object({ actorRef: s.id(), bestToWorst: s.array(s.enum(OUTCOMES), { min: 4, max: 4 }), basis: basis(), claimIds: idList({ max: 10 }) }), { max: 6 }),
    constraintsAndAuthority: s.array(s.text(1, 500), { max: 20 }),
    informationByActor: s.array(s.object({ actorRef: s.id(), note: s.text(1, 400) }), { max: 12 }),
    powerAsymmetry: s.text(1, 600),
    repetition: s.object({
      repeats: triState(), expectedFutureInteraction: triState(), reputation: triState(), retaliation: triState(),
      monitoring: triState(), enforcement: triState(), credibleCommitment: triState(),
    }),
    externalities: s.object({ shortTermBenefitsTo: s.array(s.text(1, 200), { max: 10 }), delayedCostsBorneBy: s.array(s.text(1, 200), { max: 10 }), note: s.text(1, 600) }),
    conditions: s.array(condition(), { min: 1, max: 20 }),
    weakeningEvidence: s.array(s.text(1, 500), { max: 20 }),
    alternativePatterns: s.array(s.object({ pattern: s.enum(PATTERN_IDS), why: s.text(1, 400) }), { max: 8 }),
    missingFacts: s.array(s.text(1, 400), { max: 20 }),
    counterevidence: s.array(s.text(1, 500), { max: 20 }),
    evidenceClaimIds: idList({ max: 40 }),
    analyst: actorRef(),
    modelVersion: s.text(1, 100),
    assessedAt: s.datetime(),
    correctionHistoryNote: s.text(1, 300),
    abstentionReason: s.nullable(s.text(1, 600)),
    uncertainty: uncertainty(),
  },
  (v, p, i, fail) => {
    for (const [k, c] of v.conditions.entries()) {
      if (c.met !== 'unknown' && c.claimIds.length === 0) fail(['conditions', k, 'claimIds'], 'a met / not_met condition must cite at least one claim');
    }
    if (v.status === 'not_enough_evidence' && !v.abstentionReason) fail('abstentionReason', 'abstaining requires a stated reason');
    if (v.status === 'reviewed_analytical_lens' && v.reviewStatus !== 'approved') fail('status', 'reviewed_analytical_lens requires an approved review');
  },
);
