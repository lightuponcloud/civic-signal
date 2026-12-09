// SYNTHETIC FIXTURES - strategic cases and pattern assessments (positive / negative / insufficient-evidence / other lenses).
// These are teaching fixtures about fictional states. They are not findings about real actors.
import { fixture, model } from './_helpers.js';

const W = { start: '2019-01-01', end: null };
const ANALYST = { id: 'fixture-analyst', type: 'human' };
const MV = 'fixture-rubric/1.0';
const AT = '2026-12-01T09:00:00Z';

const tri = (value, claimIds = [], note = 'Not assessed in this fixture.') => ({ value, claimIds, note });
const cond = (conditionId, met, basis, claimIds, note) => ({ conditionId, met, basis, claimIds, note });
const opt = (label, modelLabel, basis, claimIds = []) => ({ label, modelLabel, basis, claimIds });

const assessment = (id, o) =>
  fixture(id, {
    timeWindow: W, affectedGroups: [], incentives: [], ordinalPreferences: [], constraintsAndAuthority: [], informationByActor: [],
    powerAsymmetry: 'Not assessed.', repetition: {
      repeats: tri('unknown'), expectedFutureInteraction: tri('unknown'), reputation: tri('unknown'), retaliation: tri('unknown'),
      monitoring: tri('unknown'), enforcement: tri('unknown'), credibleCommitment: tri('unknown'),
    },
    externalities: { shortTermBenefitsTo: [], delayedCostsBorneBy: [], note: 'Not assessed.' },
    weakeningEvidence: [], alternativePatterns: [], missingFacts: [], counterevidence: [], evidenceClaimIds: [],
    analyst: ANALYST, modelVersion: MV, assessedAt: AT, correctionHistoryNote: 'No corrections recorded.', abstentionReason: null,
    ...o,
  });

export const strategicCases = [
  fixture('sc_fx_fishery', {
    title: 'Shared fishery quota (synthetic)', summary: 'Two fictional states share a fishery under a joint quota and renegotiate periodically.', timeWindow: W,
    actors: [
      { ref: 'ent_aldoria', label: 'Aldoria', evidencedRole: 'Quota holder and commission member', claimIds: ['cl_fx_fish_quota'] },
      { ref: 'ent_brevan', label: 'Brevan', evidencedRole: 'Quota holder and commission member', claimIds: ['cl_fx_fish_quota'] },
    ],
    affectedGroups: ['Coastal fishing communities in both states'], claimIds: ['cl_fx_fish_quota', 'cl_fx_fish_exceed', 'cl_fx_fish_both_better', 'cl_fx_fish_gain', 'cl_fx_fish_meetings', 'cl_fx_fish_reporting', 'cl_fx_fish_decline'], syntheticTeachingCase: true,
  }),
  fixture('sc_fx_border', {
    title: 'Boundary marker dispute (synthetic)', summary: 'Two fictional states disagree about marker positions and have agreed to talks.', timeWindow: { start: '2025-02-01', end: null },
    actors: [
      { ref: 'ent_aldoria', label: 'Aldoria', evidencedRole: 'Party to the exchange of notes', claimIds: ['cl_fx_border_notes'] },
      { ref: 'ent_cestria', label: 'Cestria', evidencedRole: 'Party to the exchange of notes', claimIds: ['cl_fx_border_notes'] },
    ],
    affectedGroups: ['Border communities'], claimIds: ['cl_fx_border_notes', 'cl_fx_border_cestria', 'cl_fx_border_aldoria'], syntheticTeachingCase: true,
  }),
  fixture('sc_fx_registry', {
    title: 'Vessel registry talks (synthetic)', summary: 'Two fictional states hold talks about sharing vessel-registry data. Almost nothing else is documented.', timeWindow: { start: '2026-06-01', end: null },
    actors: [
      { ref: 'ent_aldoria', label: 'Aldoria', evidencedRole: 'Party to the talks', claimIds: ['cl_fx_registry'] },
      { ref: 'ent_brevan', label: 'Brevan', evidencedRole: 'Party to the talks', claimIds: ['cl_fx_registry'] },
    ],
    affectedGroups: [], claimIds: ['cl_fx_registry'], syntheticTeachingCase: true,
  }),
  fixture('sc_fx_dredging', {
    title: 'Harbour dredging procurement (synthetic)', summary: 'A fictional ministry delegates a dredging contract; an audit describes incentives, information and who bears later costs.', timeWindow: { start: '2026-02-01', end: null },
    actors: [
      { ref: 'ent_aldoria', label: 'Aldoria (public institutions)', evidencedRole: 'Procuring state', claimIds: ['cl_fx_dredge_delegation'] },
      { ref: 'off_fx_minister_a', label: 'Minister A (synthetic)', evidencedRole: 'Minister responsible for the contract notice', claimIds: ['cl_fx_dredge_award'] },
    ],
    affectedGroups: ['Municipal taxpayers', 'Harbour operator'], claimIds: ['cl_fx_dredge_award', 'cl_fx_dredge_delegation', 'cl_fx_dredge_incentive', 'cl_fx_dredge_info', 'cl_fx_dredge_benefit', 'cl_fx_dredge_cost'], syntheticTeachingCase: true,
  }),
  fixture('sc_fx_press', {
    title: 'Correspondent travel rules (synthetic)', summary: 'A fictional regulation requires approval for foreign correspondents\' travel.', timeWindow: { start: '2026-07-01', end: null },
    actors: [{ ref: 'ent_cestria', label: 'Cestria', evidencedRole: 'Issuer of the regulation', claimIds: ['cl_fx_press_reg'] }, { ref: 'ent_aldoria', label: 'Aldoria', evidencedRole: 'Home state of some correspondents (illustrative)', claimIds: ['cl_fx_press_reg'] }],
    affectedGroups: ['Foreign correspondents'], claimIds: ['cl_fx_press_reg'], syntheticTeachingCase: true,
  }),
];

const FISH_ACTORS = [{ ref: 'ent_aldoria', evidencedRole: 'Quota holder' }, { ref: 'ent_brevan', evidencedRole: 'Quota holder' }];
const PD_PREF = (actorRef) => ({ actorRef, bestToWorst: ['DC', 'CC', 'DD', 'CD'], basis: 'analytical_estimate', claimIds: ['cl_fx_fish_both_better', 'cl_fx_fish_gain'] });

export const patternAssessments = [
  // POSITIVE example: structure supported by cited evidence -> possible fit (still a lens, not a finding).
  assessment('pa_fx_fishery_rpd', {
    caseId: 'sc_fx_fishery', pattern: 'repeated_prisoners_dilemma', status: 'possible_fit',
    headline: 'The cited evidence is consistent with a repeated Prisoner\'s Dilemma structure (teaching fixture).',
    actors: FISH_ACTORS, affectedGroups: ['Coastal fishing communities in both states'],
    choices: ['ent_aldoria', 'ent_brevan'].map((a) => ({ actorRef: a, options: [opt('Keep catch within quota', 'cooperate', 'observed', ['cl_fx_fish_quota']), opt('Exceed quota', 'defect', 'observed', ['cl_fx_fish_exceed'])] })),
    incentives: [
      { actorRef: 'ent_aldoria', description: 'Gains extra short-term catch by exceeding quota while the other complies.', basis: 'sourced_fact', claimIds: ['cl_fx_fish_gain'], timing: 'Short term' },
      { actorRef: 'ent_brevan', description: 'Gains extra short-term catch by exceeding quota while the other complies.', basis: 'sourced_fact', claimIds: ['cl_fx_fish_gain'], timing: 'Short term' },
      { actorRef: 'ent_aldoria', description: 'Long-run catches are higher under mutual compliance than under mutual overfishing.', basis: 'sourced_fact', claimIds: ['cl_fx_fish_both_better'], timing: 'Long term' },
    ],
    ordinalPreferences: [PD_PREF('ent_aldoria'), PD_PREF('ent_brevan')],
    constraintsAndAuthority: ['The Commission can renegotiate allocations but the protocol provides no inspection.'],
    informationByActor: [{ actorRef: 'ent_aldoria', note: 'Sees the other state\'s self-reported figures only.' }, { actorRef: 'ent_brevan', note: 'Sees the other state\'s self-reported figures only.' }],
    powerAsymmetry: 'None evidenced in the cited sources.',
    repetition: {
      repeats: tri('evidenced', ['cl_fx_fish_meetings'], 'Annual meetings; three-year renegotiation.'), expectedFutureInteraction: tri('evidenced', ['cl_fx_fish_meetings'], 'Allocations are renegotiated.'),
      reputation: tri('unknown'), retaliation: tri('unknown'), monitoring: tri('not_evidenced', ['cl_fx_fish_reporting'], 'Self-reported figures; no inspection.'),
      enforcement: tri('not_evidenced', ['cl_fx_fish_reporting'], 'No enforcement mechanism is described.'), credibleCommitment: tri('unknown'),
    },
    externalities: { shortTermBenefitsTo: ['Each state\'s fleet in the year of overfishing'], delayedCostsBorneBy: ['Both states\' fishing communities through lower later stock'], note: 'Stock decline is reported; attribution to catches is not established here.' },
    conditions: [
      cond('multiple_actors', 'met', 'sourced_fact', ['cl_fx_fish_quota'], 'Two states share the quota.'),
      cond('choices_identifiable', 'met', 'sourced_fact', ['cl_fx_fish_exceed'], 'Compliance and exceeding quota are both observed options.'),
      cond('mutual_cooperation_beats_mutual_defection', 'met', 'sourced_fact', ['cl_fx_fish_both_better'], 'Stated by the Commission report.'),
      cond('defection_tempting_given_other_choice', 'met', 'sourced_fact', ['cl_fx_fish_gain'], 'Stated by the Commission report.'),
      cond('interaction_repeats', 'met', 'sourced_fact', ['cl_fx_fish_meetings'], 'Annual meetings.'),
      cond('future_interaction_expected', 'met', 'sourced_fact', ['cl_fx_fish_meetings'], 'Renegotiation every three years.'),
      cond('monitoring_possible', 'not_met', 'sourced_fact', ['cl_fx_fish_reporting'], 'Self-reported figures only.'),
    ],
    weakeningEvidence: ['An independent inspection regime or binding penalty would change the incentives described.', 'Evidence that either state\'s quota is set above its sustainable share would weaken the cooperation/defection labels.'],
    alternativePatterns: [{ pattern: 'public_goods_free_rider', why: 'The stock is a shared resource; the free-rider lens may fit equally well.' }, { pattern: 'externality', why: 'Stock depletion is a delayed cost borne by both fleets.' }],
    missingFacts: ['Each state\'s actual preferences beyond the Commission\'s projections', 'Whether reputation effects operate through the Commission'],
    counterevidence: ['Observed overfishing does not show intent by either state.'], evidenceClaimIds: ['cl_fx_fish_decline'],
    uncertainty: 'Possible fit only. "Defect" and "cooperate" are neutral model labels, not judgments of conduct.',
  }),
  // NEGATIVE example: PD tested and contradicted -> weak fit; alternatives offered.
  assessment('pa_fx_border_pd', {
    caseId: 'sc_fx_border', pattern: 'prisoners_dilemma', status: 'weak_fit', timeWindow: { start: '2025-02-01', end: null },
    headline: 'A Prisoner\'s Dilemma lens is weakened: one party\'s stated preference does not show a temptation to defect (teaching fixture).',
    actors: [{ ref: 'ent_aldoria', evidencedRole: 'Party to the notes' }, { ref: 'ent_cestria', evidencedRole: 'Party to the notes' }],
    choices: ['ent_aldoria', 'ent_cestria'].map((a) => ({ actorRef: a, options: [opt('Joint survey', 'cooperate', 'inferred', ['cl_fx_border_notes']), opt('Unilateral fence', 'defect', 'inferred', ['cl_fx_border_cestria'])] })),
    incentives: [{ actorRef: 'ent_cestria', description: 'States a preference for a joint survey over unilateral fencing by either side.', basis: 'sourced_fact', claimIds: ['cl_fx_border_cestria'], timing: 'Not stated' }],
    ordinalPreferences: [{ actorRef: 'ent_cestria', bestToWorst: ['CC', 'DC', 'DD', 'CD'], basis: 'analytical_estimate', claimIds: ['cl_fx_border_cestria'] }],
    powerAsymmetry: 'Not established.', conditions: [
      cond('multiple_actors', 'met', 'sourced_fact', ['cl_fx_border_notes'], 'Two parties exchanged notes.'),
      cond('choices_identifiable', 'met', 'analytical_estimate', ['cl_fx_border_cestria'], 'Both options are named in the position paper; whether they are available to each is inferred.'),
      cond('mutual_cooperation_beats_mutual_defection', 'met', 'analytical_estimate', ['cl_fx_border_cestria'], 'Cestria states a preference for the joint survey.'),
      cond('defection_tempting_given_other_choice', 'not_met', 'sourced_fact', ['cl_fx_border_cestria'], 'Cestria ranks the joint survey above unilateral action even if the other side cooperates.'),
    ],
    weakeningEvidence: ['Cestria\'s stated preference ordering does not follow the Prisoner\'s Dilemma ordering.'],
    alternativePatterns: [{ pattern: 'coordination_assurance', why: 'Aldoria conditions its approach on Cestria also committing, which resembles an assurance problem.' }, { pattern: 'credible_commitment', why: 'Neither side\'s commitment is described as binding.' }],
    missingFacts: ['Aldoria\'s own ranking of outcomes', 'Costs of a unilateral fence to each side'],
    counterevidence: ['Cestria\'s position paper states a preference for cooperation.'], evidenceClaimIds: ['cl_fx_border_aldoria'],
    uncertainty: 'A weak fit says the lens is not supported by the cited evidence, not that either party is cooperative or uncooperative.',
  }),
  assessment('pa_fx_border_assurance', {
    caseId: 'sc_fx_border', pattern: 'coordination_assurance', status: 'candidate_pattern', timeWindow: { start: '2025-02-01', end: null },
    headline: 'An assurance (Stag Hunt) lens is a candidate; one required condition is still unknown (teaching fixture).',
    actors: [{ ref: 'ent_aldoria', evidencedRole: 'Party to the notes' }, { ref: 'ent_cestria', evidencedRole: 'Party to the notes' }],
    choices: ['ent_aldoria', 'ent_cestria'].map((a) => ({ actorRef: a, options: [opt('Commit to a joint survey', 'cooperate', 'inferred', ['cl_fx_border_aldoria']), opt('Act alone', 'defect', 'inferred', [])] })),
    incentives: [{ actorRef: 'ent_aldoria', description: 'Would consider a joint survey provided the other side commits as well.', basis: 'sourced_fact', claimIds: ['cl_fx_border_aldoria'], timing: 'Conditional' }],
    conditions: [
      cond('multiple_stable_outcomes', 'met', 'analytical_estimate', ['cl_fx_border_aldoria', 'cl_fx_border_cestria'], 'Both parties name a joint survey as acceptable if the other commits.'),
      cond('best_outcome_needs_mutual_participation', 'met', 'sourced_fact', ['cl_fx_border_cestria'], 'A joint survey needs both sides.'),
      cond('unilateral_commitment_is_risky', 'unknown', 'analytical_estimate', [], 'No cost of acting alone is documented.'),
    ],
    alternativePatterns: [{ pattern: 'prisoners_dilemma', why: 'Tested separately and weakly supported.' }], missingFacts: ['Cost of committing when the other side does not', 'Verification arrangements for a joint survey'],
    counterevidence: [], evidenceClaimIds: [], uncertainty: 'Candidate only; one required condition is unknown.',
  }),
  // INSUFFICIENT EVIDENCE example: abstain.
  assessment('pa_fx_registry_pd', {
    caseId: 'sc_fx_registry', pattern: 'prisoners_dilemma', status: 'not_enough_evidence', timeWindow: { start: '2026-06-01', end: null },
    headline: 'Not enough evidence to apply a Prisoner\'s Dilemma lens; abstaining (teaching fixture).',
    actors: [{ ref: 'ent_aldoria', evidencedRole: 'Party to the talks' }, { ref: 'ent_brevan', evidencedRole: 'Party to the talks' }],
    choices: [{ actorRef: 'ent_aldoria', options: [opt('Share registry data', 'other', 'inferred', [])] }],
    conditions: [cond('multiple_actors', 'unknown', 'sourced_fact', [], 'Two parties are mentioned but their interdependence is not documented.')],
    abstentionReason: 'The only evidence is a one-line statement that talks are ongoing. No options, incentives or consequences are documented, so no lens can be tested.',
    missingFacts: ['Options available to each party', 'Costs and benefits of sharing', 'Any prior data-sharing record'], evidenceClaimIds: ['cl_fx_registry'],
    uncertainty: 'Abstaining is the correct output when evidence is this thin.',
  }),
  // OTHER LENSES (not PD): principal-agent and externality.
  assessment('pa_fx_dredge_pa', {
    caseId: 'sc_fx_dredging', pattern: 'principal_agent', status: 'possible_fit', timeWindow: { start: '2026-02-01', end: null },
    headline: 'The audit describes a delegation with divergent incentives and unequal information (teaching fixture).',
    actors: [{ ref: 'ent_aldoria', evidencedRole: 'Principal (public)' }, { ref: 'off_fx_minister_a', evidencedRole: 'Minister responsible for the notice' }],
    choices: [{ actorRef: 'ent_aldoria', options: [opt('Delegate procurement', 'other', 'observed', ['cl_fx_dredge_delegation'])] }],
    incentives: [{ actorRef: 'ent_aldoria', description: 'The procurement office\'s bonus depends on signature date, not completion quality.', basis: 'sourced_fact', claimIds: ['cl_fx_dredge_incentive'], timing: 'At signature' }],
    constraintsAndAuthority: ['The oversight committee cannot access cost-estimate data.'],
    conditions: [
      cond('delegation_relationship', 'met', 'sourced_fact', ['cl_fx_dredge_delegation'], 'Procurement was delegated.'),
      cond('agent_incentives_diverge', 'met', 'sourced_fact', ['cl_fx_dredge_incentive'], 'Bonus is tied to signature date.'),
      cond('information_asymmetry', 'met', 'sourced_fact', ['cl_fx_dredge_info'], 'Cost data is not available to the oversight body.'),
      cond('limited_monitoring', 'met', 'sourced_fact', ['cl_fx_dredge_info'], 'Same record.'),
    ],
    weakeningEvidence: ['Publication of the cost estimates to the committee, or a quality-linked bonus, would weaken the fit.'],
    alternativePatterns: [{ pattern: 'externality', why: 'Later maintenance costs fall on a different body (assessed separately).' }],
    missingFacts: ['Why a restricted tender was used', 'Whether any bid was rejected'], counterevidence: ['One bid does not show that the price was unfavourable.'], evidenceClaimIds: ['cl_fx_dredge_award'],
    uncertainty: 'The lens describes incentive structure; it does not establish that anyone acted on those incentives.',
  }),
  assessment('pa_fx_dredge_ext', {
    caseId: 'sc_fx_dredging', pattern: 'externality', status: 'possible_fit', timeWindow: { start: '2026-02-01', end: null },
    headline: 'Benefits arrive early for one group while maintenance costs fall later on another (teaching fixture).',
    actors: [{ ref: 'ent_aldoria', evidencedRole: 'Procuring state' }], affectedGroups: ['Harbour operator', 'Municipal taxpayers'],
    choices: [{ actorRef: 'ent_aldoria', options: [opt('Award the contract', 'other', 'observed', ['cl_fx_dredge_award'])] }],
    externalities: { shortTermBenefitsTo: ['Harbour operator (deeper-draught access from 2026)'], delayedCostsBorneBy: ['Municipal budget (maintenance from 2029)'], note: 'Costs are an audit estimate.' },
    conditions: [
      cond('concentrated_early_benefit', 'met', 'sourced_fact', ['cl_fx_dredge_benefit'], 'Access gains from 2026.'),
      cond('dispersed_or_delayed_cost', 'met', 'sourced_fact', ['cl_fx_dredge_cost'], 'Maintenance costs from 2029.'),
      cond('beneficiaries_and_cost_bearers_differ', 'met', 'sourced_fact', ['cl_fx_dredge_benefit', 'cl_fx_dredge_cost'], 'Operator vs municipal budget.'),
    ],
    weakeningEvidence: ['A cost-sharing agreement with the operator would weaken the fit.'], alternativePatterns: [{ pattern: 'principal_agent', why: 'See the companion assessment.' }],
    missingFacts: ['Whether the operator contributes to maintenance'], counterevidence: ['Municipal taxpayers may also gain from port activity.'], evidenceClaimIds: [],
    uncertainty: 'The audit gives an estimate; actual costs may differ.',
  }),
  // MODEL-PROPOSED, UNREVIEWED: appears in the review queue and is withheld from publication.
  assessment('pa_fx_press_isolation_pending', {
    caseId: 'sc_fx_press', pattern: 'information_isolation', status: 'candidate_pattern', timeWindow: { start: '2026-07-01', end: null },
    author: model('fixture-model-proposal'), reviewStatus: 'pending_review', analyst: model('fixture-model-proposal'),
    headline: 'Proposed candidate lens awaiting human review: restrictions on correspondent travel (teaching fixture).',
    actors: [{ ref: 'ent_cestria', evidencedRole: 'Issuer of the regulation' }],
    choices: [{ actorRef: 'ent_cestria', options: [opt('Require prior approval for travel', 'other', 'observed', ['cl_fx_press_reg'])] }],
    conditions: [
      cond('restrictions_documented', 'met', 'sourced_fact', ['cl_fx_press_reg'], 'The regulation requires prior approval.'),
      cond('verification_reduced', 'unknown', 'analytical_estimate', [], 'No evidence yet about effects on verification.'),
      cond('scope_and_duration_defined', 'met', 'sourced_fact', ['cl_fx_press_reg'], 'Regulation text defines the requirement.'),
    ],
    alternativePatterns: [{ pattern: 'principal_agent', why: 'Not tested.' }], missingFacts: ['Approval rates', 'Effect on independent reporting'], counterevidence: [], evidenceClaimIds: [],
    uncertainty: 'Model-proposed; one required condition unknown. Not to be read as an established interpretation.',
  }),
];

export const patternEvidence = [
  fixture('pe_fx_fish_1', { assessmentId: 'pa_fx_fishery_rpd', claimId: 'cl_fx_fish_both_better', role: 'supports', basis: 'sourced_fact', note: 'States the collective ordering required by the lens.' }),
  fixture('pe_fx_fish_2', { assessmentId: 'pa_fx_fishery_rpd', claimId: 'cl_fx_fish_reporting', role: 'weakens', basis: 'sourced_fact', note: 'Without monitoring, reciprocity may be harder to sustain; this weakens the "repeated" dynamics but not the one-shot structure.' }),
  fixture('pe_fx_border_1', { assessmentId: 'pa_fx_border_pd', claimId: 'cl_fx_border_cestria', role: 'weakens', basis: 'sourced_fact', note: 'Stated preference for the cooperative option.' }),
];
