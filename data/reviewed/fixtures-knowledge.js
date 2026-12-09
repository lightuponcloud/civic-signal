// SYNTHETIC FIXTURES - knowledge tree.
import { fixture, model } from './_helpers.js';

const node = (id, label, kind, basis, summary, o = {}) =>
  fixture(id, { label, kind, basis, summary, claimIds: [], simulationRunRef: null, suggestedReading: null, confidence: 'medium', reviewer: null, ...o });
const edge = (id, fromId, toId, relation, basis, note, o = {}) =>
  fixture(id, { fromId, toId, relation, basis, claimIds: [], confidence: 'medium', note, reviewer: null, ...o });

export const knowledgeNodes = [
  node('kn_fx_run_coop', 'Sustained mutual cooperation in a Game Lab run', 'game_achievement', 'simulated', 'A teaching run in which two reciprocating strategies cooperated for most rounds. A simulation result, not an observation.', { simulationRunRef: 'run_example_tft_vs_tft', confidence: 'low' }),
  node('kn_fx_event_overfish', 'Combined catches above the sustainable total (synthetic fishery)', 'observed_event', 'empirical', 'In the synthetic fishery both states reported catches above quota in 2024 and stock biomass fell.', { claimIds: ['cl_fx_fish_exceed', 'cl_fx_fish_decline'] }),
  node('kn_fx_mech_future', 'Repeated interaction raises the future cost of defecting', 'mechanism', 'theoretical', 'When the same actors meet again, a gain from defecting now can be offset by lost cooperation later.'),
  node('kn_fx_theory_rpd', 'Repeated Prisoner\'s Dilemma and the shadow of the future', 'theory', 'theoretical', 'A standard game-theory account of why cooperation can persist among repeat players.', { suggestedReading: 'Axelrod, R. (1984), The Evolution of Cooperation. Citation not verified by project reviewers.' }),
  node('kn_fx_analogy_fishery', 'A shared fishery with weak monitoring may resemble a repeated Prisoner\'s Dilemma', 'analogy', 'editorial', 'An editorial analogy used in the Strategic Patterns fixtures; not a finding.', { confidence: 'low' }),
  node('kn_fx_evidence_fish', 'Commission report on incentives and projected catches', 'evidence', 'empirical', 'The Commission report states projected long-run catches and short-term gains.', { claimIds: ['cl_fx_fish_both_better', 'cl_fx_fish_gain'] }),
  node('kn_fx_caveat_alt', 'Quota disputes can also reflect disagreement about stock estimates or coordination problems', 'caveat', 'editorial', 'Other lenses (coordination, free riding) and measurement disputes may explain the same observations.'),
  node('kn_fx_caveat_sim', 'Simulation runs are teaching illustrations only', 'caveat', 'simulated', 'A game outcome does not predict real behavior, establish a mechanism, or validate any assessment or forecast.'),
];

export const knowledgeEdges = [
  edge('ke_fx_1', 'kn_fx_run_coop', 'kn_fx_mech_future', 'illustrates', 'simulated', 'In the simulation, reciprocal rules and repeated rounds produced cooperation. This illustrates the mechanism in the model only.'),
  edge('ke_fx_2', 'kn_fx_event_overfish', 'kn_fx_mech_future', 'consistent_with', 'empirical', 'The observations are consistent with weak future consequences for overfishing; other explanations exist.', { claimIds: ['cl_fx_fish_exceed', 'cl_fx_fish_decline'], confidence: 'low' }),
  edge('ke_fx_3', 'kn_fx_mech_future', 'kn_fx_theory_rpd', 'is_an_instance_of', 'theoretical', 'The mechanism is part of the standard repeated-game account.', { confidence: 'high' }),
  edge('ke_fx_4', 'kn_fx_theory_rpd', 'kn_fx_analogy_fishery', 'may_resemble', 'editorial', 'The fishery case may resemble this theory under the conditions assessed in the Strategic Patterns fixtures.', { confidence: 'low' }),
  edge('ke_fx_5', 'kn_fx_analogy_fishery', 'kn_fx_evidence_fish', 'is_supported_by', 'empirical', 'The Commission report supports the incentive structure assumed by the analogy.', { claimIds: ['cl_fx_fish_both_better', 'cl_fx_fish_gain'] }),
  edge('ke_fx_6', 'kn_fx_analogy_fishery', 'kn_fx_caveat_alt', 'is_qualified_by', 'editorial', 'The analogy should be read alongside alternative explanations.'),
  edge('ke_fx_7', 'kn_fx_run_coop', 'kn_fx_caveat_sim', 'is_qualified_by', 'simulated', 'A simulation run cannot serve as evidence about real actors.'),
  // Model-proposed and unreviewed: appears in the review queue only.
  edge('ke_fx_pending', 'kn_fx_event_overfish', 'kn_fx_theory_rpd', 'may_resemble', 'theoretical', 'Proposed by a model: the overfishing observations may resemble the repeated PD theory.', { author: model('fixture-model-proposal'), reviewStatus: 'pending_review', confidence: 'low' }),
];
