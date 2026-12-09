// Strategic Patterns: candidate lens library and the fit / abstention evaluator.
// A fit indicator here is a transparent rubric count, NOT a calibrated probability.

export const STATUS_RANK = ['not_enough_evidence', 'weak_fit', 'candidate_pattern', 'possible_fit', 'reviewed_analytical_lens'];
export const STATUS_LABEL = {
  not_enough_evidence: 'Not enough evidence', weak_fit: 'Weak fit', candidate_pattern: 'Candidate pattern',
  possible_fit: 'Possible fit', reviewed_analytical_lens: 'Reviewed analytical lens',
};

const c = (id, text, required = true) => ({ id, text, required });

export const PATTERN_LIBRARY = {
  prisoners_dilemma: {
    label: "Prisoner's Dilemma",
    summary: 'Two or more actors each have a better individual outcome from "defecting" whatever the other does, yet both do worse under mutual defection than under mutual cooperation. "Defect" is a neutral model label, not an accusation.',
    conditions: [
      c('multiple_actors', 'Two or more interdependent actors are evidenced.'),
      c('choices_identifiable', 'Each actor has an identifiable cooperative and non-cooperative option.'),
      c('mutual_cooperation_beats_mutual_defection', 'Mutual cooperation is better for the actors collectively than mutual defection.'),
      c('defection_tempting_given_other_choice', 'Given the other actor\'s choice, each actor has an incentive to defect.'),
      c('no_binding_enforcement', 'No binding enforcement changes those incentives.', false),
    ],
  },
  repeated_prisoners_dilemma: {
    label: "Repeated Prisoner's Dilemma",
    summary: 'A Prisoner\'s Dilemma structure that recurs, so future interaction, reputation and retaliation can change incentives.',
    conditions: [
      c('multiple_actors', 'Two or more interdependent actors are evidenced.'),
      c('choices_identifiable', 'Each actor has an identifiable cooperative and non-cooperative option.'),
      c('mutual_cooperation_beats_mutual_defection', 'Mutual cooperation is better collectively than mutual defection.'),
      c('defection_tempting_given_other_choice', 'Each actor has a one-shot incentive to defect given the other\'s choice.'),
      c('interaction_repeats', 'The interaction demonstrably repeats.'),
      c('future_interaction_expected', 'Future interaction is expected by the actors.', false),
      c('monitoring_possible', 'Actions can be observed by the other actor.', false),
    ],
  },
  public_goods_free_rider: {
    label: 'Public goods / free rider / collective action',
    summary: 'A shared benefit that non-contributors cannot easily be excluded from, so each actor may prefer others to bear the cost.',
    conditions: [
      c('shared_benefit_hard_to_exclude', 'The benefit is shared and non-contributors are hard to exclude.'),
      c('contributors_bear_costs', 'Contributors bear identifiable costs.'),
      c('free_riding_possible', 'Individual actors could benefit without contributing.'),
      c('group_better_off_if_all_contribute', 'The group is better off if enough actors contribute.'),
    ],
  },
  coordination_assurance: {
    label: 'Coordination / assurance (Stag Hunt)',
    summary: 'Several outcomes are stable, and the best one requires mutual participation that each actor is only willing to give if it trusts the other will too.',
    conditions: [
      c('multiple_stable_outcomes', 'More than one stable joint outcome is evidenced.'),
      c('best_outcome_needs_mutual_participation', 'The jointly best outcome needs mutual participation.'),
      c('unilateral_commitment_is_risky', 'Acting alone while the other does not is costly.'),
      c('assurance_lacking', 'Verification or assurance of the other\'s action is limited.', false),
    ],
  },
  chicken_brinkmanship: {
    label: 'Chicken / brinkmanship',
    summary: 'Mutual escalation is the worst outcome for both, but each prefers the other to yield first.',
    conditions: [
      c('mutual_escalation_worst', 'Mutual escalation is worst for both actors.'),
      c('each_prefers_other_yields', 'Each actor prefers that the other yields.'),
      c('escalation_signals_observed', 'Escalation or commitment signalling is observed.', false),
    ],
  },
  repeated_game_dynamics: {
    label: 'Repeated-game dynamics (shadow of the future)',
    summary: 'Repeated interaction, reputation and retaliation change the incentives actors face.',
    conditions: [
      c('interaction_repeats', 'The interaction demonstrably repeats.'),
      c('future_value_of_cooperation', 'Future cooperation is valuable to the actors.'),
      c('reputation_or_retaliation_observed', 'Reputation effects or retaliation are documented.', false),
      c('monitoring_possible', 'Actions can be observed.', false),
    ],
  },
  principal_agent: {
    label: 'Principal-agent problem',
    summary: 'A decision-maker acts for a represented group but their incentives or information can diverge from that group\'s.',
    conditions: [
      c('delegation_relationship', 'A delegation or representation relationship is documented.'),
      c('agent_incentives_diverge', 'The agent\'s incentives are evidenced to differ from the principal\'s interests.'),
      c('information_asymmetry', 'The agent has information the principal lacks.'),
      c('limited_monitoring', 'Monitoring or remedies available to the principal are limited.', false),
    ],
  },
  information_isolation: {
    label: 'Isolation / restricted information (cautious analogy)',
    summary: 'Restricted information flow, contact or verification. "Iron Curtain-like" wording is allowed only when observable facts support it.',
    conditions: [
      c('restrictions_documented', 'Restrictions on information, contact or verification are documented by a primary record.'),
      c('verification_reduced', 'Independent verification is measurably reduced.'),
      c('scope_and_duration_defined', 'The scope and duration of restrictions are defined.'),
    ],
  },
  externality: {
    label: 'Externality (short-term benefit, delayed or dispersed cost)',
    summary: 'Benefits go to decision-makers or concentrated groups early, while costs fall later or on a broader public.',
    conditions: [
      c('concentrated_early_benefit', 'A concentrated or early benefit is documented.'),
      c('dispersed_or_delayed_cost', 'A dispersed or delayed cost is documented.'),
      c('beneficiaries_and_cost_bearers_differ', 'Beneficiaries and cost-bearers are different groups.'),
    ],
  },
  credible_commitment: {
    label: 'Credible commitment / enforcement problem',
    summary: 'A commitment would be valuable, but an actor may later have reason to deviate and nothing reliably binds it.',
    conditions: [
      c('commitment_would_be_valuable', 'A commitment would benefit the parties.'),
      c('later_incentive_to_deviate', 'An incentive to deviate later is evidenced.'),
      c('binding_mechanism_absent_or_weak', 'Enforcement or binding mechanisms are absent or weak.'),
    ],
  },
};

// Standard PD preference order for an actor, writing outcomes as "own action, other's action": T > R > P > S.
export const PD_ORDER = ['DC', 'CC', 'DD', 'CD'];
export const isPdOrdering = (bestToWorst) => PD_ORDER.every((o, i) => bestToWorst[i] === o);

export function evaluatePattern(a) {
  const lib = PATTERN_LIBRARY[a.pattern];
  if (!lib) throw new Error(`Unknown pattern ${a.pattern}`);
  const byId = new Map(a.conditions.map((x) => [x.conditionId, x]));
  const problems = [];
  const reasons = [];

  const rows = lib.conditions.map((def) => {
    const rec = byId.get(def.id);
    return { ...def, met: rec ? rec.met : 'unknown', basis: rec?.basis ?? null, claimIds: rec?.claimIds ?? [], recorded: Boolean(rec) };
  });

  // Ordinal-preference cross-check for PD lenses: stated conditions must not contradict the stated ordering.
  const isPd = a.pattern === 'prisoners_dilemma' || a.pattern === 'repeated_prisoners_dilemma';
  let orderingFails = [];
  if (isPd && a.ordinalPreferences.length) {
    orderingFails = a.ordinalPreferences.filter((p) => !isPdOrdering(p.bestToWorst)).map((p) => p.actorRef);
    const dd = rows.find((r) => r.id === 'defection_tempting_given_other_choice');
    if (orderingFails.length && dd && dd.met === 'met') problems.push(`Condition "defection_tempting_given_other_choice" is marked met, but the stated ordinal preferences of ${orderingFails.join(', ')} do not follow the PD ordering (own D vs other C > CC > DD > own C vs other D).`);
  }
  if (isPd && a.actors.length < 2) problems.push('A Prisoner\'s Dilemma lens needs at least two actors.');

  const req = rows.filter((r) => r.required);
  const m = req.filter((r) => r.met === 'met').length;
  const nm = req.filter((r) => r.met === 'not_met').length;
  const u = req.filter((r) => r.met === 'unknown').length;
  let ceiling;
  let abstain = false;
  if (m === 0 && u + nm === req.length) {
    ceiling = 'not_enough_evidence'; abstain = true;
    reasons.push(nm > 0 ? 'No required condition is supported and at least one is contradicted; this lens should be set aside or replaced.' : 'No required condition is supported by cited evidence.');
  } else if (nm > 0) {
    ceiling = 'weak_fit';
    reasons.push(`Required condition(s) not met: ${req.filter((r) => r.met === 'not_met').map((r) => r.id).join(', ')}. Evidence conflicts with this lens; consider alternatives.`);
  } else if (u > req.length / 2) {
    ceiling = 'not_enough_evidence'; abstain = true;
    reasons.push('More than half of the required conditions are unknown; abstaining.');
  } else if (u > 0) {
    ceiling = 'candidate_pattern';
    reasons.push(`Required condition(s) still unknown: ${req.filter((r) => r.met === 'unknown').map((r) => r.id).join(', ')}.`);
  } else {
    ceiling = 'possible_fit';
    const sourcedRequired = req.some((r) => r.basis === 'sourced_fact');
    if (!sourcedRequired) { ceiling = 'candidate_pattern'; reasons.push('All required conditions rest on analytical estimates only; capped at candidate pattern until a sourced fact supports at least one.'); }
    else reasons.push('All required conditions are supported by cited evidence. This is a possible fit, not a finding.');
  }
  if (orderingFails.length) {
    if (STATUS_RANK.indexOf(ceiling) > 1) ceiling = 'weak_fit';
    reasons.push(`Stated preference ordering departs from the PD ordering for: ${orderingFails.join(', ')}.`);
  }
  if (ceiling === 'possible_fit' && a.reviewStatus === 'approved') ceiling = 'reviewed_analytical_lens';

  const status = a.status;
  if (STATUS_RANK.indexOf(status) > STATUS_RANK.indexOf(ceiling)) problems.push(`Recorded status "${status}" exceeds the evidence-supported ceiling "${ceiling}".`);
  if (abstain && status !== 'not_enough_evidence') problems.push('The evaluator recommends abstaining (not_enough_evidence).');
  if (a.alternativePatterns.length === 0 && status !== 'not_enough_evidence') problems.push('List at least one plausible alternative pattern.');
  if (a.missingFacts.length === 0 && status !== 'not_enough_evidence') problems.push('List missing facts (or state that none were identified).');

  const supported = rows.filter((r) => r.met === 'met').length;
  return {
    ceiling, abstain, reasons, problems, ok: problems.length === 0,
    required: { met: m, notMet: nm, unknown: u, total: req.length },
    indicator: { supported, total: rows.length, text: `${supported} of ${rows.length} rubric criteria supported by cited evidence (rubric indicator only; not a probability or a measure of certainty).` },
    rows,
  };
}
