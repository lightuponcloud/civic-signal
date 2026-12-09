// SYNTHETIC FIXTURES - accountability: officials, actions, commitments, assessments, corrections.
import { fixture } from './_helpers.js';

const CH = 'Corrections channel: see the project README (synthetic placeholder; no real contact).';

export const officials = [
  fixture('off_fx_minister_a', { name: 'Minister A (synthetic)', publicRole: 'Minister of Water Infrastructure', institution: 'Ministry of Water Infrastructure (synthetic)', jurisdictionId: 'ent_aldoria', termStart: '2024-06-01', termEnd: null }),
];

export const actions = [
  fixture('act_fx_intro', {
    officialId: 'off_fx_minister_a', institution: 'Ministry of Water Infrastructure (synthetic)', actionType: 'introduced', date: '2025-10-02',
    authority: 'Ministry authority to propose appropriations under the (synthetic) Budget Procedure Act.',
    description: 'The Ministry introduced Appropriations Bill 2026 containing a line item for the Northern Reservoir Repair Programme.',
    claimIds: ['cl_fx_bill_intro'], attributionCategory: 'directly_documented_action',
    attributionRationale: 'The bill text names the Ministry as the introducing body and Minister A as its sponsor.',
    counterevidence: ['None identified in the sources checked.'], otherRelevantActors: ['Cabinet (synthetic), which approved the budget package'],
    uncertainty: 'The bill text shows the introduction; it does not show who proposed the line item internally.', correctionChannel: CH,
  }),
  fixture('act_fx_testimony', {
    officialId: 'off_fx_minister_a', institution: 'Ministry of Water Infrastructure (synthetic)', actionType: 'testified_in_support', date: '2025-11-05',
    authority: 'Ministerial attendance at the Budget Committee hearing.',
    description: 'Minister A spoke in committee in support of keeping line 4120 in the bill.',
    claimIds: ['cl_fx_testimony'], attributionCategory: 'documented_contribution',
    attributionRationale: 'The transcript records supportive testimony; it does not show that the testimony changed the outcome.',
    counterevidence: [], otherRelevantActors: ['Budget Committee members (synthetic)'],
    uncertainty: 'Contribution to the final inclusion of the line is not established.', correctionChannel: CH,
  }),
  // NOTE: stored with the date as first recorded; a published correction (cor_fx_vote_date) fixes it without erasing history.
  fixture('act_fx_vote', {
    officialId: null, institution: 'Assembly of Aldoria (synthetic)', actionType: 'voted_for', date: '2025-11-18',
    authority: 'Legislative authority of the Assembly to pass appropriations.',
    description: 'The Assembly passed Appropriations Bill 2026 in a recorded roll-call vote.',
    claimIds: ['cl_fx_vote'], attributionCategory: 'directly_documented_action',
    attributionRationale: 'The roll-call record shows the Assembly passing the bill.',
    counterevidence: [], otherRelevantActors: ['Individual members voted differently; see the roll-call record'],
    uncertainty: 'This record concerns the Assembly as a body, not any individual member.', correctionChannel: CH,
  }),
  fixture('act_fx_release', {
    officialId: 'off_fx_minister_a', institution: 'Ministry of Water Infrastructure (synthetic)', actionType: 'signed', date: '2026-03-02',
    authority: 'Ministerial authority to release appropriated funds.',
    description: 'Minister A signed an order authorising the first instalment of programme funds.',
    claimIds: ['cl_fx_release'], attributionCategory: 'directly_documented_action',
    attributionRationale: 'The order bears the Minister\'s signature and date.',
    counterevidence: ['None identified in the sources checked.'], otherRelevantActors: ['Regional Water Authority of Aldoria (synthetic), the receiving body'],
    uncertainty: 'The order authorises release; it does not show that funds were received or spent.', correctionChannel: CH,
  }),
  fixture('act_fx_loss', {
    officialId: 'off_fx_minister_a', institution: 'Regional Water Authority of Aldoria (synthetic)', actionType: 'outcome_observed', date: '2026-09-10',
    authority: 'Reporting by the Regional Water Authority.',
    description: 'The reported reservoir water-loss rate was lower in the 2026 report than in the 2025 report. This outcome occurred during Minister A\'s tenure.',
    claimIds: ['cl_fx_loss', 'cl_fx_weather'], attributionCategory: 'outcome_during_tenure',
    attributionRationale: 'The outcome is recorded during the tenure; the sources do not link it to a specific action by the Minister.',
    counterevidence: ['A news report notes above-average rainfall in the same period.'], otherRelevantActors: ['Regional Water Authority of Aldoria (synthetic)'],
    uncertainty: 'Tenure and timing alone do not establish causation.', correctionChannel: CH,
  }),
  fixture('act_fx_delay', {
    officialId: null, institution: 'Ministry of Water Infrastructure and Regional Water Authority (both synthetic)', actionType: 'outcome_observed', date: '2026-05-12',
    authority: 'Joint responsibility for the second instalment.',
    description: 'Release of the second instalment was delayed; the Ministry and the Authority each state that they were waiting on the other.',
    claimIds: ['cl_fx_delay_ministry', 'cl_fx_delay_authority'], attributionCategory: 'unclear_contested',
    attributionRationale: 'The two institutions give competing accounts and the cited records do not settle which step was outstanding.',
    counterevidence: ['Each institution\'s statement contradicts the other\'s account.'], otherRelevantActors: ['Ministry of Water Infrastructure (synthetic)', 'Regional Water Authority of Aldoria (synthetic)'],
    uncertainty: 'Responsibility for the delay is contested and unresolved on the available record.', correctionChannel: CH,
  }),
];

export const commitments = [
  fixture('pc_fx_water', {
    statement: 'We will fund the Northern Reservoir Repair Programme in the 2026 budget.', speakerOfficialId: 'off_fx_minister_a', speakerRole: 'Minister of Water Infrastructure',
    statedOn: '2025-09-14', sourceId: 'src_fx_speech_a', quotationContext: 'Closing remarks of a public speech on water infrastructure (synthetic).',
    scope: 'Funding of one named programme in one budget year.', deadline: null,
    fulfillmentCriteria: ['A budget line for the programme exists in the enacted 2026 budget', 'A funds release order is issued', 'A Milestone 1 implementation report is published'],
    authorityOrDependency: 'Needs Assembly approval of the budget and release by the Ministry.',
    relatedActionIds: ['act_fx_intro', 'act_fx_testimony', 'act_fx_vote', 'act_fx_release'], claimIds: ['cl_fx_promise'],
  }),
  fixture('pc_fx_permits', {
    statement: 'Permit processing will take no more than 30 days by 31 March 2026.', speakerOfficialId: 'off_fx_minister_a', speakerRole: 'Minister of Water Infrastructure',
    statedOn: '2025-11-03', sourceId: 'src_fx_permit_promise', quotationContext: 'Press statement on permit processing (synthetic).',
    scope: 'Water-infrastructure permits handled by the Ministry.', deadline: '2026-03-31',
    fulfillmentCriteria: ['Median processing time of 30 days or less, published by an official source, for a period ending on or before 2026-03-31'],
    authorityOrDependency: 'Ministry permit office staffing and systems.', relatedActionIds: [], claimIds: ['cl_fx_permit_promise'],
  }),
  fixture('pc_fx_clinics', {
    statement: 'The Eastern Clinics Rollout will open 12 clinics by 30 June 2027.', speakerOfficialId: 'off_fx_minister_a', speakerRole: 'Speaking for the Ministry of Health (synthetic)',
    statedOn: '2026-06-10', sourceId: 'src_fx_clinic_promise', quotationContext: 'Press statement announcing a rollout (synthetic).',
    scope: 'Twelve clinics in the eastern districts.', deadline: '2027-06-30',
    fulfillmentCriteria: ['Twelve clinics listed as open in an official facilities register by 2027-06-30'],
    authorityOrDependency: 'Budget appropriation and construction contracts.', relatedActionIds: [], claimIds: ['cl_fx_clinic_promise'],
  }),
];

const common = { responseChannel: CH, responsibleInstitution: 'Ministry of Water Infrastructure (synthetic)' };

export const commitmentAssessments = [
  fixture('ca_fx_water', {
    ...common, commitmentId: 'pc_fx_water', status: 'partially evidenced', asOf: '2026-12-01',
    summary: 'The enacted 2026 budget includes the programme line and a release order was signed on 2026-03-02. The reviewed record does not show a Milestone 1 implementation report in the sources checked as of 2026-12-01.',
    searchedProviderIds: ['prov_fixture_synthetic'], searchScope: 'Synthetic fixture set: bill text, roll-call record, enacted budget, ministerial orders and the Authority publications index.',
    notFoundOrMissing: ['Milestone 1 implementation report (not listed on the Authority index snapshot of 2026-11-30)', 'Evidence of funds received or spent'],
    evidenceActionIds: ['act_fx_intro', 'act_fx_vote', 'act_fx_release'], evidenceClaimIds: ['cl_fx_enacted', 'cl_fx_release', 'cl_fx_milestone_missing'],
    alternativeExplanations: ['The report may be scheduled later (the publication calendar says "subject to approval").', 'The second-instalment delay is contested between two institutions.'],
    counterevidence: ['Both institutions state that the other was responsible for the second-instalment delay.'],
    uncertainty: 'Limited to the sources checked. This is a comparison of records and says nothing about intent.', humanReviewRequired: true,
  }),
  fixture('ca_fx_permits', {
    ...common, commitmentId: 'pc_fx_permits', status: 'record does not show fulfillment', asOf: '2026-12-01',
    summary: 'The reviewed record does not show that the 30-day permit processing target was met by 2026-03-31 in the sources checked as of 2026-12-01. The Statistics Bureau dataset checked covers data only through January 2026. This does not establish that the target was missed, and it says nothing about intent.',
    searchedProviderIds: ['prov_fixture_synthetic'], searchScope: 'Synthetic fixture set: the Statistics Bureau permit dataset and the Ministry press statement.',
    notFoundOrMissing: ['Official processing-time figures for February-March 2026', 'Any Ministry report on the target'],
    evidenceActionIds: [], evidenceClaimIds: ['cl_fx_permit_stats'],
    alternativeExplanations: ['Later data may have been published outside the sources checked.', 'The Bureau\'s next release is "to be confirmed".'],
    counterevidence: [], uncertainty: 'Absence of data in a limited source set is not evidence that the target was or was not met.', humanReviewRequired: true,
  }),
  fixture('ca_fx_clinics', {
    ...common, commitmentId: 'pc_fx_clinics', status: 'not yet due', asOf: '2026-12-01',
    summary: 'The stated deadline of 2027-06-30 has not passed as of 2026-12-01, so no fulfillment assessment is made. Check the facilities register and the 2027 budget for the criteria listed.',
    searchedProviderIds: ['prov_fixture_synthetic'], searchScope: 'Synthetic fixture set only.', notFoundOrMissing: ['Facilities register entries (none expected yet)'],
    evidenceActionIds: [], evidenceClaimIds: ['cl_fx_clinic_promise'], alternativeExplanations: [], counterevidence: [],
    uncertainty: 'No assessment of progress is made before the deadline.', humanReviewRequired: false,
  }),
];

export const corrections = [
  fixture('cor_fx_vote_date', {
    createdAt: '2026-12-08T08:10:00Z', updatedAt: '2026-12-08T08:40:00Z',
    targetCollection: 'actions', targetId: 'act_fx_vote', receivedAt: '2026-12-08T08:10:00Z', receivedVia: 'Corrections channel (synthetic example)',
    description: 'The vote date was first recorded as 2025-11-18; the roll-call record cited by the claim shows 2025-11-19.',
    status: 'published', patch: { field: 'date', from: '2025-11-18', to: '2025-11-19' },
    reviewer: { id: 'fixture-reviewer', type: 'human' }, resolvedAt: '2026-12-08T08:40:00Z',
    resolutionNote: 'Date corrected. The earlier version stays visible in the record history.',
  }),
];
