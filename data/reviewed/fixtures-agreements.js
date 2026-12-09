// SYNTHETIC FIXTURES - agreements, conflicts, crosswalks. Fictional states only.
import { fixture } from './_helpers.js';

const RET = '2026-12-01T09:00:00Z';
const party = (entityId, role, partyStatus, signedOn, ratifiedOrAccededOn, provenanceSourceId, withdrawnOn = null) => ({ entityId, role, partyStatus, signedOn, ratifiedOrAccededOn, withdrawnOn, provenanceSourceId });
const hist = (status, date, sourceId) => ({ status, date, sourceId });

export const agreements = [
  fixture('agr_fx_ab_border_2005', {
    title: 'Aldoria-Brevan Border Confidence Treaty (synthetic)', alternativeTitles: ['Border Confidence Treaty'], topic: 'borders', form: 'bilateral',
    signingDate: '2005-05-10', effectiveDate: '2006-01-15', endDate: null, status: 'in_force', statusProvenanceSourceId: 'src_fx_treaty_border',
    statusHistory: [hist('signed', '2005-05-10', 'src_fx_treaty_border'), hist('ratified', '2005-12-01', 'src_fx_treaty_border'), hist('in_force', '2006-01-15', 'src_fx_treaty_border')],
    scope: 'Land boundary between Aldoria and Brevan; confidence-building measures along the line.',
    parties: [party('ent_aldoria', 'Party', 'ratified', '2005-05-10', '2005-11-01', 'src_fx_treaty_border'), party('ent_brevan', 'Party', 'ratified', '2005-05-10', '2005-12-01', 'src_fx_treaty_border')],
    depositaryOrResponsibleOrg: 'Exchange of instruments (bilateral)', textUrls: ['https://docs.fixture.invalid/src_fx_treaty_border'], retrievedAt: RET,
    obligations: [{ text: 'Parties notify each other of troop movements within 20 km of the boundary.', extraction: 'machine_unverified', sourceId: 'src_fx_treaty_border', locator: 'Art. 4' }],
    verificationNote: 'Synthetic record; status taken from the synthetic treaty text.',
  }),
  fixture('agr_fx_ab_nonaggression_1999', {
    title: 'Aldoria-Brevan Non-Aggression Pact (synthetic)', alternativeTitles: [], topic: 'non_aggression', form: 'bilateral',
    signingDate: '1999-03-02', effectiveDate: '1999-09-01', endDate: '2012-06-30', status: 'expired_terminated', statusProvenanceSourceId: 'src_fx_treaty_nonag',
    statusHistory: [hist('signed', '1999-03-02', 'src_fx_treaty_nonag'), hist('in_force', '1999-09-01', 'src_fx_treaty_nonag'), hist('expired_terminated', '2012-06-30', 'src_fx_treaty_nonag')],
    scope: 'Mutual commitment not to use force; fixed term of thirteen years.',
    parties: [party('ent_aldoria', 'Party', 'ratified', '1999-03-02', '1999-07-01', 'src_fx_treaty_nonag'), party('ent_brevan', 'Party', 'ratified', '1999-03-02', '1999-08-01', 'src_fx_treaty_nonag')],
    depositaryOrResponsibleOrg: null, textUrls: [], retrievedAt: RET, obligations: [], verificationNote: 'Synthetic record. The text sets a fixed term that lapsed.',
  }),
  fixture('agr_fx_bc_armistice_2018', {
    title: 'Brevan-Cestria Armistice (synthetic)', alternativeTitles: [], topic: 'peace_armistice', form: 'bilateral',
    signingDate: '2018-07-01', effectiveDate: '2018-07-01', endDate: null, status: 'suspended', statusProvenanceSourceId: 'src_fx_treaty_armistice',
    statusHistory: [hist('signed', '2018-07-01', 'src_fx_treaty_armistice'), hist('in_force', '2018-07-01', 'src_fx_treaty_armistice'), hist('suspended', '2023-02-10', 'src_fx_treaty_armistice')],
    scope: 'Cessation of hostilities between Brevan and Cestria.',
    parties: [party('ent_brevan', 'Party', 'signed', '2018-07-01', null, 'src_fx_treaty_armistice'), party('ent_cestria', 'Party', 'signed', '2018-07-01', null, 'src_fx_treaty_armistice')],
    depositaryOrResponsibleOrg: null, textUrls: [], retrievedAt: RET, obligations: [],
    verificationNote: 'Synthetic record. Both parties are recorded as signatories; the suspension notice is cited from the same synthetic source.',
  }),
  fixture('agr_fx_multi_water_2010', {
    title: 'Basin Water Accord (synthetic)', alternativeTitles: ['Water Accord'], topic: 'water_resources', form: 'multilateral',
    signingDate: '2010-06-01', effectiveDate: '2011-03-01', endDate: null, status: 'in_force', statusProvenanceSourceId: 'src_fx_depositary_water',
    statusHistory: [hist('signed', '2010-06-01', 'src_fx_treaty_water'), hist('ratified', '2010-09-20', 'src_fx_depositary_water'), hist('in_force', '2011-03-01', 'src_fx_depositary_water')],
    scope: 'Shared-basin water allocation and data exchange.',
    parties: [
      party('ent_aldoria', 'Party', 'ratified', '2010-06-01', '2010-09-20', 'src_fx_depositary_water'),
      party('ent_brevan', 'Party', 'ratified', '2010-06-01', '2011-01-12', 'src_fx_depositary_water'),
      party('ent_cestria', 'Signatory', 'signed', '2010-06-01', null, 'src_fx_depositary_water'),
    ],
    depositaryOrResponsibleOrg: 'Secretariat of the Basin Water Accord (synthetic)', textUrls: ['https://docs.fixture.invalid/src_fx_treaty_water'], retrievedAt: RET,
    obligations: [{ text: 'Parties exchange annual flow data.', extraction: 'machine_unverified', sourceId: 'src_fx_treaty_water', locator: 'Art. 7' }],
    verificationNote: 'Synthetic record. In force overall, but Cestria is recorded as having signed only.',
  }),
  fixture('agr_fx_bc_trade_mou', {
    title: 'Brevan-Cestria Trade Memorandum (synthetic)', alternativeTitles: [], topic: 'trade', form: 'bilateral',
    signingDate: '2021-04-01', effectiveDate: null, endDate: null, status: 'uncertain', statusProvenanceSourceId: 'src_fx_treaty_mou',
    statusHistory: [hist('signed', '2021-04-01', 'src_fx_treaty_mou'), hist('uncertain', '2024-01-01', 'src_fx_treaty_mou')],
    scope: 'Memorandum on tariff reductions.',
    parties: [party('ent_brevan', 'Party', 'signed', '2021-04-01', null, 'src_fx_treaty_mou'), party('ent_cestria', 'Party', 'unknown', null, null, 'src_fx_treaty_mou')],
    depositaryOrResponsibleOrg: null, textUrls: [], retrievedAt: RET, obligations: [],
    verificationNote: 'Only a secondary press release was found; current status could not be determined from covered sources.',
  }),
  fixture('agr_fx_veldmark_brevan_1975', {
    title: 'Veldmark-Brevan Confidence Accord (synthetic)', alternativeTitles: [], topic: 'confidence_building', form: 'bilateral',
    signingDate: '1975-06-01', effectiveDate: '1976-01-01', endDate: null, status: 'uncertain', statusProvenanceSourceId: 'src_fx_treaty_veld',
    statusHistory: [hist('signed', '1975-06-01', 'src_fx_treaty_veld'), hist('in_force', '1976-01-01', 'src_fx_treaty_veld'), hist('uncertain', '1992-01-01', 'src_fx_treaty_veld')],
    scope: 'Confidence-building measures between the Federation of Veldmark and Brevan.',
    parties: [party('ent_veldmark', 'Party', 'ratified', '1975-06-01', '1975-12-01', 'src_fx_treaty_veld'), party('ent_brevan', 'Party', 'ratified', '1975-06-01', '1975-12-15', 'src_fx_treaty_veld')],
    depositaryOrResponsibleOrg: null, textUrls: [], retrievedAt: RET, obligations: [],
    verificationNote: 'After the Federation dissolved in 1991, whether any successor continues the accord is not established in covered sources.',
  }),
];

const cw = (id, dataset, originalId, originalLabel, entityId, mappingStatus, rationale, confidence, o = {}) =>
  fixture(id, { entityId, sourceDataset: dataset, datasetRelease: '2026.0-fixture', originalId, originalLabel, validFrom: null, validTo: null, mappingStatus, rationale, confidence, reviewer: null, ...o });

export const crosswalks = [
  cw('cw_fx_a_aldoria', 'fx-conflict-a', 'A-101', 'Government of Aldoria', 'ent_aldoria', 'mapped', 'Dataset label names the government of the state directly.', 'high'),
  cw('cw_fx_a_brevan', 'fx-conflict-a', 'A-202', 'Government of Brevan', 'ent_brevan', 'mapped', 'Dataset label names the government of the state directly.', 'high'),
  cw('cw_fx_a_cestria', 'fx-conflict-a', 'A-303', 'Government of Cestria', 'ent_cestria', 'mapped', 'Dataset label names the government of the state directly.', 'high'),
  cw('cw_fx_a_veldmark', 'fx-conflict-a', 'A-050', 'Federation of Veldmark', 'ent_veldmark', 'mapped', 'Mapped to the historical federation itself for events before 1992; not to any present-day state.', 'high', { validTo: '1991-12-31' }),
  cw('cw_fx_a_veld_succ', 'fx-conflict-a', 'A-051', 'Veldmark (successor forces, unspecified)', 'ent_northveld', 'contested', 'Dataset does not say which successor state the forces belonged to; Northveld is one candidate and Southveld another.', 'low', { validFrom: '1992-01-01' }),
  cw('cw_fx_a_unresolved', 'fx-conflict-a', 'A-999', 'Eastern Militia Alliance', null, 'unresolved', 'Non-state alliance with no stable mapping to any state entity.', 'low'),
  cw('cw_fx_b_aldoria', 'fx-conflict-b', 'B-1', 'Aldoria', 'ent_aldoria', 'mapped', 'Event-level dataset uses short country names.', 'medium'),
  cw('cw_fx_b_cestria', 'fx-conflict-b', 'B-3', 'Cestria', 'ent_cestria', 'mapped', 'Event-level dataset uses short country names.', 'medium'),
];

const DA = { datasetId: 'fx-conflict-a', datasetRelease: '2026.0-fixture', definition: 'Organized armed violence between two parties (synthetic Dataset A).', threshold: 'At least 25 battle-related deaths in a calendar year', inclusionCriteria: 'Annual conflict-dyad level; state and non-state parties.' };
const DB = { datasetId: 'fx-conflict-b', datasetRelease: '2026.0-fixture', definition: 'Individual organized-violence events with at least one death (synthetic Dataset B).', threshold: 'At least 1 reported death per event', inclusionCriteria: 'Event level; counts are events, not conflicts.' };
const actor = (originalId, originalLabel, crosswalkId) => ({ originalId, originalLabel, crosswalkId });

export const conflicts = [
  fixture('cf_fx_ab_1988', { ...DA, originalConflictId: 'A-C-0042', periodStart: '1988-03-01', periodEnd: '1994-08-31', sourceActors: [actor('A-101', 'Government of Aldoria', 'cw_fx_a_aldoria'), actor('A-202', 'Government of Brevan', 'cw_fx_a_brevan')], eventOrBattleDeathCount: 1200, countUnit: 'battle-related deaths (Dataset A, fixture)', uncertainty: 'Synthetic estimate; real datasets report ranges.' }),
  fixture('cf_fx_bc_2014', { ...DA, originalConflictId: 'A-C-0107', periodStart: '2014-05-01', periodEnd: '2019-03-31', sourceActors: [actor('A-202', 'Government of Brevan', 'cw_fx_a_brevan'), actor('A-303', 'Government of Cestria', 'cw_fx_a_cestria'), actor('A-999', 'Eastern Militia Alliance', 'cw_fx_a_unresolved')], eventOrBattleDeathCount: 800, countUnit: 'battle-related deaths (Dataset A, fixture)', uncertainty: 'Synthetic estimate.' }),
  fixture('cf_fx_vb_1976', { ...DA, originalConflictId: 'A-C-0013', periodStart: '1976-02-01', periodEnd: '1980-11-30', sourceActors: [actor('A-050', 'Federation of Veldmark', 'cw_fx_a_veldmark'), actor('A-202', 'Government of Brevan', 'cw_fx_a_brevan')], eventOrBattleDeathCount: 300, countUnit: 'battle-related deaths (Dataset A, fixture)', uncertainty: 'Synthetic estimate.' }),
  fixture('cf_fx_nb_1993', { ...DA, originalConflictId: 'A-C-0058', periodStart: '1993-01-01', periodEnd: '1993-09-30', sourceActors: [actor('A-051', 'Veldmark (successor forces, unspecified)', 'cw_fx_a_veld_succ'), actor('A-202', 'Government of Brevan', 'cw_fx_a_brevan')], eventOrBattleDeathCount: 60, countUnit: 'battle-related deaths (Dataset A, fixture)', uncertainty: 'The dataset does not identify which successor state is involved.' }),
  fixture('cf_fx_ac_2016', { ...DB, originalConflictId: 'B-E-9001', periodStart: '2016-01-01', periodEnd: '2017-12-31', sourceActors: [actor('B-1', 'Aldoria', 'cw_fx_b_aldoria'), actor('B-3', 'Cestria', 'cw_fx_b_cestria')], eventOrBattleDeathCount: 45, countUnit: 'lethal events (Dataset B, fixture)', uncertainty: 'Event counts in Dataset B are not comparable with deaths in Dataset A.' }),
];
