// SYNTHETIC FIXTURES - forecasts, revisions, resolutions, watch signals. Illustrative only.
import { fixture } from './_helpers.js';

const ANALYST = { id: 'fixture-analyst', type: 'human' };
const REVIEWER = { id: 'fixture-reviewer', type: 'human' };

const qual = (level, note) => ({ kind: 'qualitative', probability: null, qualitative: level, methodNote: note });
const model = (p, note) => ({ kind: 'uncalibrated_model_output', probability: p, qualitative: null, methodNote: note });
const documented = (p, note) => ({ kind: 'documented_probability', probability: p, qualitative: null, methodNote: note });

const rev = (id, forecastId, revisedOn, oldEstimate, newEstimate, reason, evidenceClaimIds) =>
  fixture(id, { forecastId, revisedOn, oldEstimate, newEstimate, reason, evidenceClaimIds, revisedBy: ANALYST });

const fc = (id, o) =>
  fixture(id, {
    populationOrGeography: 'Aldoria (fictional)', analyst: ANALYST, modelOrRuleVersion: 'fixture-rule/1.0', causalCaveats: [], missingFacts: [], baseRate: null,
    resolutionId: null, kindLabel: 'forecast', ...o,
  });

const ind = (id, definition, sourceId, cadence, deadline, raises, lowers, watchSignalId) =>
  ({ id, definition, sourceId, cadence, deadline, raisesConfidenceIf: raises, lowersConfidenceIf: lowers, watchSignalId });

const E1 = qual('moderate', 'Qualitative judgement from the publication calendar and one missing-index observation. No probability is given because no documented method supports a number.');
const E2a = documented(0.6, 'Reference class: ten synthetic comparable dataset releases, seven published within nine months of period end; adjusted down for the unconfirmed release date. Synthetic illustration.');
const E2b = documented(0.7, 'Reference class: ten synthetic comparable dataset releases, seven published within nine months of period end (0.7). Release calendar entry still unconfirmed. Synthetic illustration.');

export const forecasts = [
  fc('fc_fx_milestone', {
    question: 'Will the Regional Water Authority of Aldoria publish a Milestone 1 implementation report for the Northern Reservoir Repair Programme on its public reports page by 2027-03-31?',
    outcomeDefinition: 'A document titled or described as a Milestone 1 implementation report for the programme appears on the Authority public reports page, dated on or before 2027-03-31.',
    startDate: '2026-12-08', deadline: '2027-03-31', horizonDescription: 'About four months', currentEstimate: E1,
    evidenceClaimIds: ['cl_fx_milestone_missing', 'cl_fx_calendar', 'cl_fx_release'],
    assumptions: ['The Authority continues to use its public reports page as the publication channel.', 'The calendar entry "subject to approval" reflects a real intention to publish.'],
    causalCaveats: ['Publication timing depends on internal approval that the sources do not describe.'], missingFacts: ['Whether a draft report exists', 'Whether the second-instalment dispute affects reporting'],
    alternativeScenarios: [{ label: 'Published on time', description: 'The report appears before the deadline, possibly after the calendar\'s next quarterly slot.' }, { label: 'Delayed', description: 'The report appears after 2027-03-31 or is combined with a later milestone.' }, { label: 'Not published', description: 'No standalone Milestone 1 report is published.' }],
    changeConditions: ['A published draft or consultation notice would raise confidence.', 'A revised calendar that drops the milestone reports would lower it.'],
    indicators: [
      ind('ind_fx_report_page', 'Authority public reports page lists a Milestone 1 report.', 'src_fx_authority_index', 'Check monthly', '2027-03-31', 'A listing appears before the deadline.', 'The calendar is revised to remove the item.', 'ws_fx_report_page'),
      ind('ind_fx_calendar', 'Authority publication calendar still lists programme milestone reports.', 'src_fx_pub_calendar', 'Check quarterly', null, 'The entry is confirmed without "subject to approval".', 'The entry is removed or postponed.', 'ws_fx_calendar'),
    ],
    revisionIds: ['frv_fx_milestone_1'], resolution: { rule: 'Resolves "occurred" if the report page lists a Milestone 1 report dated on or before 2027-03-31; otherwise "did_not_occur".', source: 'Authority public reports page (archived copy on the resolution date)', expectedResolutionDate: '2027-04-07', reviewer: null },
    uncertainty: 'Qualitative confidence only. The scenario is a published-document question and says nothing about anyone\'s intent.',
  }),
  fc('fc_fx_permit_data', {
    question: 'Will the Aldoria Statistics Bureau publish permit processing time data covering January to March 2026 by 2027-01-31?',
    outcomeDefinition: 'The Bureau permit processing times dataset on its website includes figures for the period January to March 2026, published on or before 2027-01-31.',
    startDate: '2026-12-08', deadline: '2027-01-31', horizonDescription: 'About eight weeks', currentEstimate: E2b,
    evidenceClaimIds: ['cl_fx_permit_stats', 'cl_fx_stat_calendar', 'cl_fx_base_rate'],
    assumptions: ['The dataset keeps its current structure.'], causalCaveats: [], missingFacts: ['The Bureau\'s internal release schedule'],
    alternativeScenarios: [{ label: 'Published', description: 'A new release includes the period.' }, { label: 'Not published', description: 'No release includes the period by the deadline.' }],
    baseRate: { referenceClass: 'Ten comparable synthetic dataset releases', note: 'Seven were published within nine months of the period end. Synthetic and too small to generalise.' },
    changeConditions: ['A dated entry on the release calendar would raise the estimate.'],
    indicators: [ind('ind_fx_stat_calendar', 'Release calendar shows a dated update for the permit dataset.', 'src_fx_stat_calendar', 'Check monthly', '2027-01-31', 'A date before the deadline is listed.', 'The entry stays "to be confirmed" in January.', 'ws_fx_permit_data')],
    revisionIds: ['frv_fx_permit_1', 'frv_fx_permit_2'], resolution: { rule: 'Resolves "occurred" if the dataset includes figures for January-March 2026 published by 2027-01-31.', source: 'Statistics Bureau dataset page', expectedResolutionDate: '2027-02-07', reviewer: null },
    uncertainty: 'The probability rests on a small synthetic reference class and is not a calibrated forecast.',
  }),
  fc('fc_fx_release_notice', {
    question: 'Will the Ministry publish the funds release order for the Northern Reservoir Repair Programme on its public notices page by 2026-03-31?',
    outcomeDefinition: 'The release order appears on the Ministry public notices page dated on or before 2026-03-31.',
    startDate: '2025-12-21', deadline: '2026-03-31', horizonDescription: 'About three months', currentEstimate: model(0.8, 'Model-drafted estimate; no documented method. Uncalibrated.'),
    evidenceClaimIds: ['cl_fx_enacted'], assumptions: ['The Ministry publishes ministerial orders as a matter of practice.'], causalCaveats: [], missingFacts: [],
    alternativeScenarios: [{ label: 'Published', description: 'Order listed by deadline.' }, { label: 'Not published', description: 'Order not listed by deadline.' }],
    changeConditions: ['A signed order would raise the estimate.'],
    indicators: [ind('ind_fx_notice', 'Order listed on the notices page.', 'src_fx_release_order', 'Check weekly', '2026-03-31', 'Order appears.', 'Deadline approaches with no listing.', 'ws_fx_release_notice')],
    revisionIds: ['frv_fx_notice_1', 'frv_fx_notice_2'], resolution: { rule: 'Resolves "occurred" if the order is listed with a date on or before 2026-03-31.', source: 'Ministry notices page', expectedResolutionDate: '2026-04-07', reviewer: REVIEWER },
    resolutionId: 'res_fx_notice', uncertainty: 'Uncalibrated model output. Resolved outcome scored for transparency only.',
  }),
  fc('fc_fx_baseline', {
    question: 'Will the Regional Water Authority publish its hydrology baseline report by 2026-09-30?',
    outcomeDefinition: 'A hydrology baseline report appears on the Authority reports page dated on or before 2026-09-30.',
    startDate: '2026-04-01', deadline: '2026-09-30', horizonDescription: 'About six months', currentEstimate: model(0.4, 'Model-drafted estimate; no documented method. Uncalibrated.'),
    evidenceClaimIds: ['cl_fx_calendar'], assumptions: ['The report is still planned.'], causalCaveats: [], missingFacts: ['Planned date'],
    alternativeScenarios: [{ label: 'Published', description: 'Listed by the deadline.' }, { label: 'Not published', description: 'Not listed by the deadline.' }],
    changeConditions: ['A published date would change the estimate.'],
    indicators: [ind('ind_fx_baseline', 'Report listed on the Authority reports page.', 'src_fx_authority_index', 'Check monthly', '2026-09-30', 'Report appears.', 'Calendar slips.', 'ws_fx_baseline')],
    revisionIds: ['frv_fx_baseline_1', 'frv_fx_baseline_2'], resolution: { rule: 'Resolves "occurred" if listed by 2026-09-30.', source: 'Authority reports page', expectedResolutionDate: '2026-10-07', reviewer: REVIEWER },
    resolutionId: 'res_fx_baseline', uncertainty: 'Uncalibrated model output.',
  }),
  fc('fc_fx_timetable', {
    question: 'Will the Regional Water Authority publish a revised programme timetable by 2026-10-31?',
    outcomeDefinition: 'A revised timetable for the programme appears on the Authority reports page dated on or before 2026-10-31.',
    startDate: '2026-08-01', deadline: '2026-10-31', horizonDescription: 'About three months', currentEstimate: qual('low', 'Qualitative; no documented method.'),
    evidenceClaimIds: ['cl_fx_delay_authority'], assumptions: ['The work plan is under revision.'], causalCaveats: [], missingFacts: ['Whether the work plan was approved'],
    alternativeScenarios: [{ label: 'Published', description: 'A timetable appears.' }, { label: 'Not published', description: 'No timetable appears.' }],
    changeConditions: ['Ministry sign-off on the revised work plan would raise confidence.'],
    indicators: [ind('ind_fx_timetable', 'Revised timetable listed.', 'src_fx_authority_letter', 'Check monthly', '2026-10-31', 'Ministry sign-off is reported.', 'Dispute continues.', 'ws_fx_timetable')],
    revisionIds: ['frv_fx_timetable_1'], resolution: { rule: 'Resolves "occurred" if a revised timetable is listed by 2026-10-31.', source: 'Authority reports page', expectedResolutionDate: '2026-11-07', reviewer: null },
    uncertainty: 'Past its deadline and not yet resolved: this forecast is shown as unresolved, not as correct or incorrect.',
  }),
];

export const forecastRevisions = [
  rev('frv_fx_milestone_1', 'fc_fx_milestone', '2026-12-08', null, E1, 'Initial estimate from the publication calendar and the index snapshot.', ['cl_fx_milestone_missing', 'cl_fx_calendar']),
  rev('frv_fx_permit_1', 'fc_fx_permit_data', '2026-11-20', null, E2a, 'Initial estimate from the reference class, adjusted for the unconfirmed date.', ['cl_fx_base_rate']),
  rev('frv_fx_permit_2', 'fc_fx_permit_data', '2026-12-08', E2a, E2b, 'Reference-class rate applied without the downward adjustment after rechecking the release calendar; the entry is still unconfirmed.', ['cl_fx_base_rate', 'cl_fx_stat_calendar']),
  rev('frv_fx_notice_1', 'fc_fx_release_notice', '2025-12-21', null, model(0.6, 'Model-drafted estimate; no documented method. Uncalibrated.'), 'Initial estimate after the budget was enacted.', ['cl_fx_enacted']),
  rev('frv_fx_notice_2', 'fc_fx_release_notice', '2026-02-15', model(0.6, 'Model-drafted estimate; no documented method. Uncalibrated.'), model(0.8, 'Model-drafted estimate; no documented method. Uncalibrated.'), 'Raised after the committee stage was completed.', ['cl_fx_enacted']),
  rev('frv_fx_baseline_1', 'fc_fx_baseline', '2026-04-01', null, model(0.6, 'Model-drafted estimate; no documented method. Uncalibrated.'), 'Initial estimate from the publication calendar.', ['cl_fx_calendar']),
  rev('frv_fx_baseline_2', 'fc_fx_baseline', '2026-08-15', model(0.6, 'Model-drafted estimate; no documented method. Uncalibrated.'), model(0.4, 'Model-drafted estimate; no documented method. Uncalibrated.'), 'Lowered because no draft had appeared by mid-August.', ['cl_fx_calendar']),
  rev('frv_fx_timetable_1', 'fc_fx_timetable', '2026-08-01', null, qual('low', 'Qualitative; no documented method.'), 'Initial estimate during the contested second-instalment period.', ['cl_fx_delay_authority']),
];

export const resolutions = [
  fixture('res_fx_notice', { forecastId: 'fc_fx_release_notice', outcome: 'occurred', resolvedOn: '2026-04-02', resolutionSourceId: 'src_fx_release_order', reviewer: REVIEWER, notes: 'The order is dated 2026-03-02 and was listed on the notices page. Synthetic resolution.' }),
  fixture('res_fx_baseline', { forecastId: 'fc_fx_baseline', outcome: 'did_not_occur', resolvedOn: '2026-10-05', resolutionSourceId: 'src_fx_authority_index', reviewer: REVIEWER, notes: 'No hydrology baseline report was listed by the deadline in the index checked. Synthetic resolution.' }),
];

const sig = (id, o) => fixture(id, { forecastId: null, deadline: null, staleAfterDays: 45, ...o });

export const watchSignals = [
  sig('ws_fx_report_page', {
    title: 'Is a Milestone 1 report listed on the Authority reports page?', caseLabel: 'Northern Reservoir Repair Programme (synthetic)', forecastId: 'fc_fx_milestone', deadline: '2027-03-31',
    plainExplanation: 'The programme set a milestone report as one way to see implementation progress. Check the Authority\'s public reports page for it.',
    claimIds: ['cl_fx_milestone_missing', 'cl_fx_calendar'], sourceIds: ['src_fx_authority_index', 'src_fx_pub_calendar'], lastChecked: '2026-12-01', recordedStatus: 'not yet observed',
    whyItMatters: 'A published report is a direct, checkable record of implementation, unlike a statement of intent.',
    cannotEstablish: 'A missing report does not show that work has not happened, and a published report does not show outcomes.',
    uncertainty: 'The check covers one index page at one date.', neutralQuestions: ['Is there a dated, published implementation report, or only a public statement?', 'Which body is responsible for publishing it?'], nextCheck: 'Authority reports page, monthly until 2027-03-31.',
  }),
  sig('ws_fx_calendar', {
    title: 'Does the publication calendar still list programme milestone reports?', caseLabel: 'Northern Reservoir Repair Programme (synthetic)', forecastId: 'fc_fx_milestone', deadline: null,
    plainExplanation: 'The calendar says milestone reports are quarterly, subject to approval. A change to the calendar would be informative.',
    claimIds: ['cl_fx_calendar'], sourceIds: ['src_fx_pub_calendar'], lastChecked: '2026-12-01', recordedStatus: 'observed',
    whyItMatters: 'The calendar is the Authority\'s own statement of planned publications.', cannotEstablish: 'A calendar entry is a plan, not a delivered report.',
    uncertainty: 'Plans can change.', neutralQuestions: ['Has the calendar entry been confirmed, moved or removed?'], nextCheck: 'Authority calendar, quarterly.',
  }),
  sig('ws_fx_permit_data', {
    title: 'Is a dated update to the permit dataset listed?', caseLabel: 'Permit processing target (synthetic)', forecastId: 'fc_fx_permit_data', deadline: '2027-01-31',
    plainExplanation: 'The only dataset checked ends in January 2026. A dated release covering January-March 2026 would allow the target to be compared with data.',
    claimIds: ['cl_fx_permit_stats', 'cl_fx_stat_calendar'], sourceIds: ['src_fx_permit_stats', 'src_fx_stat_calendar'], lastChecked: '2026-12-01', recordedStatus: 'uncertain',
    whyItMatters: 'Without data for the period, the commitment cannot be assessed either way.', cannotEstablish: 'The absence of a release does not show whether the target was met.',
    uncertainty: 'The release date is "to be confirmed".', neutralQuestions: ['Which official dataset reports the processing time for the period named in the commitment?', 'Does that dataset use the same definition of "processing time"?'], nextCheck: 'Statistics Bureau release calendar, monthly.',
  }),
  sig('ws_fx_release_notice', {
    title: 'Was the funds release order listed on the notices page?', caseLabel: 'Northern Reservoir Repair Programme (synthetic)', forecastId: 'fc_fx_release_notice', deadline: '2026-03-31', staleAfterDays: 60,
    plainExplanation: 'An order authorising the first instalment was signed and listed. This record was last checked in April and is now stale.',
    claimIds: ['cl_fx_release'], sourceIds: ['src_fx_release_order'], lastChecked: '2026-04-02', recordedStatus: 'observed',
    whyItMatters: 'A signed order is a documented step between appropriation and spending.', cannotEstablish: 'It does not show that money reached the programme or was spent as planned.',
    uncertainty: 'Recorded status is shown as stale because the last check is older than the freshness window.', neutralQuestions: ['Is there a record that the funds were received by the implementing body?'], nextCheck: 'Authority finance summary, quarterly.',
  }),
  sig('ws_fx_baseline', {
    title: 'Was a hydrology baseline report listed by 2026-09-30?', caseLabel: 'Northern Reservoir Repair Programme (synthetic)', forecastId: 'fc_fx_baseline', deadline: '2026-09-30', staleAfterDays: 90,
    plainExplanation: 'The index checked in October did not list the report by the deadline.',
    claimIds: ['cl_fx_calendar'], sourceIds: ['src_fx_authority_index'], lastChecked: '2026-10-05', recordedStatus: 'contradicted',
    whyItMatters: 'A baseline is needed to measure later change.', cannotEstablish: 'It does not show why the report was not listed, or that it does not exist.',
    uncertainty: 'One index page checked at one date.', neutralQuestions: ['Was a new date announced?'], nextCheck: 'Authority reports page, monthly.',
  }),
  sig('ws_fx_timetable', {
    title: 'Was a revised programme timetable listed?', caseLabel: 'Northern Reservoir Repair Programme (synthetic)', forecastId: 'fc_fx_timetable', deadline: '2026-10-31', staleAfterDays: 30,
    plainExplanation: 'The deadline has passed and this signal has not been resolved.',
    claimIds: ['cl_fx_delay_authority', 'cl_fx_delay_ministry'], sourceIds: ['src_fx_authority_letter', 'src_fx_ministry_notice'], lastChecked: '2026-11-10', recordedStatus: 'uncertain',
    whyItMatters: 'The two institutions give different accounts of what is outstanding.', cannotEstablish: 'Neither account is verified here, and responsibility remains contested.',
    uncertainty: 'Unresolved.', neutralQuestions: ['Which institution\'s step is recorded as outstanding in an official document?', 'Is there an independent record of the sign-off?'], nextCheck: 'Authority reports page and Ministry notices page.',
  }),
  sig('ws_fx_clinic_budget', {
    title: 'Does the 2027 budget include a clinic rollout line?', caseLabel: 'Eastern Clinics Rollout (synthetic)', deadline: '2027-06-30', staleAfterDays: 90,
    plainExplanation: 'The commitment names twelve clinics by mid-2027. A budget line and construction contracts would be checkable steps.',
    claimIds: ['cl_fx_clinic_promise'], sourceIds: ['src_fx_clinic_promise'], lastChecked: '2026-12-01', recordedStatus: 'not yet observed',
    whyItMatters: 'Funding and contracts show whether a stated target has an implementation path.', cannotEstablish: 'A budget line does not show clinics opened; the deadline has not passed.',
    uncertainty: 'The 2027 budget is not yet available in the sources checked.', neutralQuestions: ['Is there an appropriation or a signed construction contract?', 'Is there an official register that will list open clinics?'], nextCheck: '2027 budget bill, when published.',
  }),
  sig('ws_fx_dredge_data', {
    title: 'Are the dredging cost estimates shared with the oversight committee?', caseLabel: 'Harbour dredging procurement (synthetic)', deadline: null, staleAfterDays: 90,
    plainExplanation: 'The audit says the committee cannot access the cost estimates. A change in access would be observable.',
    claimIds: ['cl_fx_dredge_info', 'cl_fx_dredge_cost'], sourceIds: ['src_fx_dredge_audit'], lastChecked: '2026-12-01', recordedStatus: 'not yet observed',
    whyItMatters: 'Shared information lets the group that bears later costs check the assumptions.', cannotEstablish: 'It does not show that the price was too high or low.',
    uncertainty: 'Based on one audit report.', neutralQuestions: ['Who receives the benefit, and who bears the later maintenance costs?', 'Is there an independent review of the cost estimates?'], nextCheck: 'Oversight committee minutes.',
  }),
];
