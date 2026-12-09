// SYNTHETIC FIXTURES - core: entities, source documents, claims.
// Everything here is invented for demonstration and testing. No real person, government, agreement,
// conflict, quote or event is described. All source URLs use the reserved ".invalid" TLD.
import { fixture } from './_helpers.js';

export const entities = [
  fixture('ent_aldoria', { label: 'Republic of Aldoria', kind: 'state', iso3: 'XAA', validFrom: '1960-01-01', validTo: null, aliases: ['Aldoria', 'Aldorian Republic'], predecessorIds: [], successorIds: [], successionNote: null, recognitionNote: 'Fictional state.' }),
  fixture('ent_brevan', { label: 'Kingdom of Brevan', kind: 'state', iso3: 'XAB', validFrom: '1948-01-01', validTo: null, aliases: ['Brevan', 'Brevani Kingdom'], predecessorIds: [], successorIds: [], successionNote: null, recognitionNote: 'Fictional state.' }),
  fixture('ent_cestria', { label: 'Cestrian Union', kind: 'state', iso3: 'XAC', validFrom: '1971-01-01', validTo: null, aliases: ['Cestria', 'Union of Cestria'], predecessorIds: [], successorIds: [], successionNote: null, recognitionNote: 'Fictional state.' }),
  fixture('ent_veldmark', {
    label: 'Federation of Veldmark', kind: 'historical_state', iso3: 'XAV', validFrom: '1950-01-01', validTo: '1991-12-31', aliases: ['Veldmark'],
    predecessorIds: [], successorIds: ['ent_northveld', 'ent_southveld'],
    successionNote: 'Fictional federation dissolved in 1991. Northveld and Southveld each claim continuity for different obligations; this registry does not equate either with the Federation. Treaty succession must be assessed per instrument.',
    recognitionNote: 'Historical entity; kept distinct from present-day states.',
  }),
  fixture('ent_northveld', { label: 'Republic of Northveld', kind: 'state', iso3: 'XAN', validFrom: '1992-01-01', validTo: null, aliases: ['Northveld', 'Veldmark'], predecessorIds: ['ent_veldmark'], successorIds: [], successionNote: null, recognitionNote: 'Alias "Veldmark" is also the label of the historical Federation; resolve by date.' }),
  fixture('ent_southveld', { label: 'Southveld Commonwealth', kind: 'state', iso3: 'XAS', validFrom: '1992-01-01', validTo: null, aliases: ['Southveld'], predecessorIds: ['ent_veldmark'], successorIds: [], successionNote: null, recognitionNote: 'Fictional state; recognition of continuity contested.' }),
];

const src = (id, kind, docType, publisher, title, publishedAt) =>
  fixture(id, {
    providerId: 'prov_fixture_synthetic', kind, documentType: docType, publisher, title, publishedAt,
    url: `https://docs.fixture.invalid/${id}`, retrievedAt: '2026-12-01T09:00:00Z', language: 'en',
    excerptTermsNote: 'Synthetic text authored for this project; short excerpts only.',
  });

const MIN = 'Ministry of Water Infrastructure (synthetic)';
const ASM = 'Assembly of Aldoria (synthetic)';
const RWA = 'Regional Water Authority of Aldoria (synthetic)';

export const sources = [
  src('src_fx_speech_a', 'primary', 'Speech transcript', MIN, 'Minister A speech on the water programme (synthetic)', '2025-09-14'),
  src('src_fx_bill_text', 'primary', 'Bill text', ASM, 'Appropriations Bill 2026 (synthetic)', '2025-10-02'),
  src('src_fx_testimony', 'primary', 'Committee transcript', ASM, 'Budget Committee hearing transcript (synthetic)', '2025-11-05'),
  src('src_fx_rollcall', 'primary', 'Roll-call record', ASM, 'Roll-call record: Appropriations Bill 2026 (synthetic)', '2025-11-19'),
  src('src_fx_enacted_budget', 'primary', 'Enacted budget', ASM, 'Budget Act 2026 as enacted (synthetic)', '2025-12-20'),
  src('src_fx_release_order', 'primary', 'Ministerial order', MIN, 'Funds release order, Northern Reservoir Repair (synthetic)', '2026-03-02'),
  src('src_fx_ministry_notice', 'primary', 'Ministry statement', MIN, 'Ministry statement on second-instalment timing (synthetic)', '2026-05-02'),
  src('src_fx_authority_letter', 'primary', 'Letter', RWA, 'Authority letter on second-instalment timing (synthetic)', '2026-05-12'),
  src('src_fx_authority_index', 'primary', 'Publications index', RWA, 'Authority publications index page, snapshot (synthetic)', '2026-11-30'),
  src('src_fx_pub_calendar', 'primary', 'Publication calendar', RWA, 'Authority 2026 publication calendar (synthetic)', '2026-01-15'),
  src('src_fx_loss_report', 'primary', 'Annual report', RWA, 'Reservoir water-loss annual report 2026 (synthetic)', '2026-09-10'),
  src('src_fx_news_loss', 'secondary', 'News article', 'Aldorian Daily (synthetic)', 'Reservoir losses fall as rains return (synthetic)', '2026-09-12'),
  src('src_fx_permit_promise', 'primary', 'Press statement', MIN, 'Statement on permit processing times (synthetic)', '2025-11-03'),
  src('src_fx_permit_stats', 'primary', 'Statistical dataset', 'Aldoria Statistics Bureau (synthetic)', 'Permit processing times dataset (synthetic)', '2026-04-15'),
  src('src_fx_clinic_promise', 'primary', 'Press statement', 'Ministry of Health (synthetic)', 'Eastern Clinics Rollout announcement (synthetic)', '2026-06-10'),
  src('src_fx_headline_1', 'discovery_headline', 'Headline', 'Aldorian Daily (synthetic)', 'Water programme "stalled", says opposition (synthetic headline)', '2026-11-25'),
  src('src_fx_treaty_border', 'primary', 'Treaty text', 'Depositary of Aldoria-Brevan Border Treaty (synthetic)', 'Aldoria-Brevan Border Confidence Treaty (synthetic)', '2005-05-10'),
  src('src_fx_treaty_nonag', 'primary', 'Treaty text', 'Brevan Foreign Ministry (synthetic)', 'Aldoria-Brevan Non-Aggression Pact (synthetic)', '1999-03-02'),
  src('src_fx_treaty_armistice', 'primary', 'Treaty text', 'Cestrian Union Treaty Office (synthetic)', 'Brevan-Cestria Armistice (synthetic)', '2018-07-01'),
  src('src_fx_treaty_water', 'primary', 'Treaty text', 'Secretariat of the Basin Water Accord (synthetic)', 'Basin Water Accord (synthetic)', '2010-06-01'),
  src('src_fx_depositary_water', 'primary', 'Depositary record', 'Secretariat of the Basin Water Accord (synthetic)', 'Basin Water Accord status of ratifications (synthetic)', '2026-10-01'),
  src('src_fx_treaty_mou', 'secondary', 'Press release', 'Brevan Trade Office (synthetic)', 'Brevan-Cestria trade MoU announcement (synthetic)', '2021-04-01'),
  src('src_fx_treaty_veld', 'primary', 'Treaty text', 'Archive of the Veldmark Federation (synthetic)', 'Veldmark-Brevan Confidence Accord (synthetic)', '1975-06-01'),
  src('src_fx_codebook_a', 'primary', 'Dataset codebook', 'Fixture Conflict Dataset A (synthetic)', 'Fixture Conflict Dataset A codebook, release 2026.0 (synthetic)', '2026-01-10'),
  src('src_fx_codebook_b', 'primary', 'Dataset codebook', 'Fixture Conflict Dataset B (synthetic)', 'Fixture Conflict Dataset B codebook, release 2026.0 (synthetic)', '2026-01-10'),
  src('src_fx_fishery_report', 'primary', 'Commission report', 'Marrow Bay Fisheries Commission (synthetic)', 'Marrow Bay Fisheries Commission annual report 2024 (synthetic)', '2025-03-10'),
  src('src_fx_fishery_survey', 'secondary', 'Stock survey', 'Independent Marine Survey Institute (synthetic)', 'Marrow Bay stock survey 2024 (synthetic)', '2025-04-20'),
  src('src_fx_fishery_protocol', 'primary', 'Protocol text', 'Marrow Bay Fisheries Commission (synthetic)', 'Marrow Bay catch reporting protocol (synthetic)', '2019-02-01'),
  src('src_fx_border_notes', 'primary', 'Diplomatic notes', 'Aldoria Foreign Ministry (synthetic)', 'Exchange of notes on the Salt Ridge markers (synthetic)', '2025-02-14'),
  src('src_fx_border_position', 'primary', 'Position paper', 'Cestrian Union Foreign Office (synthetic)', 'Cestrian position on the Salt Ridge markers (synthetic)', '2025-03-03'),
  src('src_fx_registry_joint', 'primary', 'Joint statement', 'Aldoria and Brevan Maritime Offices (synthetic)', 'Joint statement on vessel registry talks (synthetic)', '2026-06-01'),
  src('src_fx_dredge_contract', 'primary', 'Contract notice', MIN, 'Harbour dredging contract award notice (synthetic)', '2026-02-10'),
  src('src_fx_dredge_audit', 'primary', 'Audit report', 'Aldoria Audit Office (synthetic)', 'Audit of the harbour dredging procurement (synthetic)', '2026-10-05'),
  src('src_fx_press_reg', 'primary', 'Regulation', 'Cestrian Union Information Ministry (synthetic)', 'Foreign correspondent travel regulation 2026 (synthetic)', '2026-07-01'),
  src('src_fx_stat_calendar', 'primary', 'Release calendar', 'Aldoria Statistics Bureau (synthetic)', 'Statistics Bureau release calendar (synthetic)', '2026-11-15'),
  src('src_fx_base_rate', 'secondary', 'Research note', 'Fixture Methods Group (synthetic)', 'Reference-class note on dataset release timing (synthetic)', '2026-11-20'),
];

const cl = (id, kind, text, refs, subjects, uncertainty, extra = {}) =>
  fixture(id, {
    kind, text, sourceRefs: refs.map(([sourceId, excerpt, locator]) => ({ sourceId, excerpt, ...(locator ? { locator } : {}) })),
    subjectIds: subjects, asOf: '2026-12-01', uncertainty, entailment: 'verified', entailmentCheckedBy: { id: 'fixture-checker', type: 'human' }, ...extra,
  });

const U = 'Synthetic fixture; wording is illustrative.';

export const claims = [
  // --- accountability ---
  cl('cl_fx_promise', 'fact', 'On 2025-09-14 Minister A stated that the Northern Reservoir Repair Programme would be funded in the 2026 budget.', [['src_fx_speech_a', 'We will fund the Northern Reservoir Repair Programme in the 2026 budget.']], ['off_fx_minister_a'], U),
  cl('cl_fx_bill_intro', 'fact', 'Appropriations Bill 2026, introduced by the Ministry on 2025-10-02, contains a line item for the Northern Reservoir Repair Programme.', [['src_fx_bill_text', 'Line 4120: Northern Reservoir Repair Programme - 12.0 million (synthetic units).', 'Schedule 2']], ['off_fx_minister_a'], U),
  cl('cl_fx_testimony', 'fact', 'In committee on 2025-11-05 Minister A spoke in support of keeping the Northern Reservoir Repair line in the bill.', [['src_fx_testimony', 'The Minister urged the committee to retain line 4120.', 'p. 3']], ['off_fx_minister_a'], U),
  cl('cl_fx_vote', 'fact', 'The Assembly passed Appropriations Bill 2026 in a recorded roll-call vote.', [['src_fx_rollcall', 'Roll call 2025-11-19: Appropriations Bill 2026 - passed.']], ['ent_aldoria'], U),
  cl('cl_fx_enacted', 'fact', 'The enacted Budget Act 2026 includes a line for the Northern Reservoir Repair Programme.', [['src_fx_enacted_budget', 'Line 4120: Northern Reservoir Repair Programme - 12.0 million (synthetic units).']], ['ent_aldoria'], U),
  cl('cl_fx_release', 'fact', 'Minister A signed a funds release order for the programme on 2026-03-02.', [['src_fx_release_order', 'Release of first instalment authorised. Signed: Minister A, 2026-03-02.']], ['off_fx_minister_a'], U),
  cl('cl_fx_delay_ministry', 'fact', 'The Ministry stated on 2026-05-02 that the second-instalment release awaited paperwork from the Regional Water Authority.', [['src_fx_ministry_notice', 'Release of the second instalment awaits completed paperwork from the Authority.']], ['ent_aldoria'], U),
  cl('cl_fx_delay_authority', 'fact', 'The Regional Water Authority stated on 2026-05-12 that it was waiting for a Ministry sign-off before the second instalment could be processed.', [['src_fx_authority_letter', 'The Authority is awaiting Ministry sign-off on the revised work plan.']], ['ent_aldoria'], U),
  cl('cl_fx_milestone_missing', 'fact', 'The Authority publications index snapshot dated 2026-11-30 lists no Milestone 1 implementation report for the programme.', [['src_fx_authority_index', 'Reports (2026): Annual water-loss report; Quarterly finance summary Q1-Q3. No other items.']], ['ent_aldoria'], 'Absence from one index page at one date; the report could exist elsewhere or be published later.'),
  cl('cl_fx_calendar', 'fact', 'The Authority 2026 publication calendar lists "Programme milestone reports" as quarterly, subject to approval.', [['src_fx_pub_calendar', 'Programme milestone reports: quarterly, subject to approval.']], ['ent_aldoria'], U),
  cl('cl_fx_loss', 'fact', 'The 2026 annual report gives a lower reservoir water-loss rate than the 2025 report.', [['src_fx_loss_report', 'Loss rate fell from 18.4% (2025 report) to 15.1% (2026 report).']], ['ent_aldoria'], U),
  cl('cl_fx_weather', 'fact', 'A news report states that rainfall in the period was above average.', [['src_fx_news_loss', 'Rainfall across the basin ran above the seasonal average this year.']], ['ent_aldoria'], U),
  cl('cl_fx_loss_hypothesis', 'causal_hypothesis', 'Repair works may have contributed to the lower reported loss rate, alongside above-average rainfall; the sources do not separate the two effects.', [['src_fx_loss_report', 'Loss rate fell from 18.4% (2025 report) to 15.1% (2026 report).'], ['src_fx_news_loss', 'Rainfall across the basin ran above the seasonal average this year.']], ['ent_aldoria'], 'Hypothesis only; no analysis separating repair effects from rainfall is cited.', { entailment: 'unverified', entailmentCheckedBy: null }),
  cl('cl_fx_permit_promise', 'fact', 'On 2025-11-03 the Ministry stated that permit processing would take no more than 30 days by 31 March 2026.', [['src_fx_permit_promise', 'Permit processing will take no more than 30 days by 31 March 2026.']], ['ent_aldoria'], U),
  cl('cl_fx_permit_stats', 'fact', 'The Statistics Bureau permit dataset published 2026-04-15 reports data through January 2026 only.', [['src_fx_permit_stats', 'Coverage: January 2024 to January 2026. Next release: to be announced.']], ['ent_aldoria'], U),
  cl('cl_fx_clinic_promise', 'fact', 'On 2026-06-10 the Ministry of Health stated that 12 clinics would open by 30 June 2027.', [['src_fx_clinic_promise', 'The Eastern Clinics Rollout will open 12 clinics by 30 June 2027.']], ['ent_aldoria'], U),
  // --- agreements & conflicts ---
  cl('cl_fx_water_status', 'fact', 'The depositary record lists Aldoria and Brevan as having ratified the Basin Water Accord and Cestria as having signed only.', [['src_fx_depositary_water', 'Ratified: Aldoria (2010-09-20), Brevan (2011-01-12). Signed, not ratified: Cestria (2010-06-01).']], ['agr_fx_multi_water_2010'], U),
  cl('cl_fx_codebook_a', 'fact', 'Dataset A defines a conflict as organized armed violence with at least 25 battle-related deaths in a year.', [['src_fx_codebook_a', 'Inclusion: at least 25 battle-related deaths per calendar year.']], ['ent_aldoria'], U),
  cl('cl_fx_codebook_b', 'fact', 'Dataset B records each lethal event with at least one death as a separate event.', [['src_fx_codebook_b', 'Inclusion: any organized-violence event with at least one reported death.']], ['ent_aldoria'], U),
  // --- strategic cases ---
  cl('cl_fx_fish_quota', 'fact', 'Aldoria and Brevan share the Marrow Bay fishery under a joint annual quota arrangement.', [['src_fx_fishery_report', 'Each State may take up to 50 percent of the total allowable catch.']], ['ent_aldoria', 'ent_brevan'], U),
  cl('cl_fx_fish_exceed', 'fact', 'Both states reported catches above their quota in 2024.', [['src_fx_fishery_report', 'In 2024 both States reported catches above their allocation.']], ['ent_aldoria', 'ent_brevan'], U),
  cl('cl_fx_fish_both_better', 'fact', 'The Commission report states that each state\'s long-run catch is higher if both keep within quota than if both exceed it.', [['src_fx_fishery_report', 'Projected long-run catches are higher for both States under compliance than under joint overfishing.']], ['ent_aldoria', 'ent_brevan'], U),
  cl('cl_fx_fish_gain', 'fact', 'The Commission report states that a state\'s short-term catch rises if it exceeds quota while the other complies.', [['src_fx_fishery_report', 'A State exceeding its allocation while the other complies gains additional short-term catch.']], ['ent_aldoria', 'ent_brevan'], U),
  cl('cl_fx_fish_meetings', 'fact', 'The Commission meets annually and the quota arrangement is renegotiated every three years.', [['src_fx_fishery_report', 'The Commission meets annually; allocations are renegotiated every three years.']], ['ent_aldoria', 'ent_brevan'], U),
  cl('cl_fx_fish_reporting', 'fact', 'Catch figures are self-reported and the protocol provides no inspection mechanism.', [['src_fx_fishery_protocol', 'Each State submits its own catch figures. The Protocol does not provide for inspection.']], ['ent_aldoria', 'ent_brevan'], U),
  cl('cl_fx_fish_decline', 'fact', 'The independent survey reports lower stock biomass in 2023 and 2024.', [['src_fx_fishery_survey', 'Biomass index declined in both 2023 and 2024.']], ['ent_aldoria', 'ent_brevan'], U),
  cl('cl_fx_border_notes', 'fact', 'In February 2025 Aldoria and Cestria exchanged notes on the Salt Ridge boundary markers and agreed to hold talks.', [['src_fx_border_notes', 'The Parties agree to hold talks on the Salt Ridge markers during 2025.']], ['ent_aldoria', 'ent_cestria'], U),
  cl('cl_fx_border_cestria', 'fact', 'Cestria\'s position paper says it prefers a joint survey to any unilateral fence-building by either side.', [['src_fx_border_position', 'The Union prefers a joint survey to unilateral fencing by either side.']], ['ent_cestria'], U),
  cl('cl_fx_border_aldoria', 'fact', 'Aldoria\'s note says it would consider a joint survey if the Cestrian Union also commits to it.', [['src_fx_border_notes', 'Aldoria will consider a joint survey provided the Union commits to it as well.']], ['ent_aldoria'], U),
  cl('cl_fx_registry', 'fact', 'A joint statement says vessel-registry data-sharing talks between Aldoria and Brevan are ongoing.', [['src_fx_registry_joint', 'Talks on registry data-sharing are ongoing.']], ['ent_aldoria', 'ent_brevan'], 'One short statement; nothing about positions, options or consequences.'),
  cl('cl_fx_dredge_award', 'fact', 'The 2026 harbour dredging contract was awarded to a single bidder after a restricted tender.', [['src_fx_dredge_contract', 'Awarded following a restricted tender; one bid received.']], ['off_fx_minister_a'], U),
  cl('cl_fx_dredge_delegation', 'fact', 'The Ministry delegated procurement for the dredging contract to its procurement office.', [['src_fx_dredge_audit', 'Procurement was delegated by the Ministry to its procurement office.']], ['ent_aldoria'], U),
  cl('cl_fx_dredge_incentive', 'fact', 'The audit report states that the procurement office\'s performance bonus is tied to contract signature date rather than to completion quality.', [['src_fx_dredge_audit', 'Performance bonuses are calculated on contract signature date; completion quality is not a factor.']], ['ent_aldoria'], U),
  cl('cl_fx_dredge_info', 'fact', 'The audit report states that the Ministry holds cost-estimate data that the oversight committee cannot access.', [['src_fx_dredge_audit', 'Cost estimates are held by the Ministry and are not available to the oversight committee.']], ['ent_aldoria'], U),
  cl('cl_fx_dredge_benefit', 'fact', 'The audit report states that the harbour operator gains deeper-draught access from 2026.', [['src_fx_dredge_audit', 'The harbour operator benefits from deeper-draught access from 2026.']], ['ent_aldoria'], U),
  cl('cl_fx_dredge_cost', 'fact', 'The audit report estimates that channel maintenance costs fall on the municipal budget from 2029.', [['src_fx_dredge_audit', 'Maintenance dredging costs transfer to the municipal budget from 2029.']], ['ent_aldoria'], U),
  cl('cl_fx_press_reg', 'fact', 'A 2026 Cestrian regulation requires foreign correspondents to obtain prior approval for travel outside the capital.', [['src_fx_press_reg', 'Foreign correspondents must obtain prior approval for travel outside the capital.']], ['ent_cestria'], 'Scope, enforcement and effect on verification are not established by this regulation alone.'),
  // --- forecasting ---
  cl('cl_fx_stat_calendar', 'fact', 'The Statistics Bureau release calendar lists the permit dataset update as "to be confirmed".', [['src_fx_stat_calendar', 'Permit processing times: next update to be confirmed.']], ['ent_aldoria'], U),
  cl('cl_fx_base_rate', 'fact', 'A reference-class note finds that 7 of 10 comparable synthetic dataset releases appeared within nine months of the period they cover.', [['src_fx_base_rate', 'Seven of ten reviewed releases appeared within nine months of period end.']], ['ent_aldoria'], 'Synthetic reference class of ten items; too small to be informative about real bodies.'),
];
