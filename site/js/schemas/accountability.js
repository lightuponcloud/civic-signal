// Official, PublicAction, PublicCommitment, CommitmentAssessment.
import { s } from './s.js';
import { rw, idList, uncertainty } from './common.js';

export const ATTRIBUTION = ['directly_documented_action', 'documented_contribution', 'outcome_during_tenure', 'unclear_contested'];
export const ACTION_TYPES = ['introduced', 'voted_for', 'voted_against', 'signed', 'ordered', 'appropriated', 'implemented', 'opposed', 'testified_in_support', 'outcome_observed'];
export const COMMITMENT_STATUSES = [
  'not yet due', 'in progress', 'evidence of fulfillment', 'partially evidenced',
  'record does not show fulfillment', 'contradicted by cited record', 'disputed', 'unable to assess',
];

export const Official = rw({
  name: s.text(1, 200),
  publicRole: s.text(1, 200),
  institution: s.text(1, 200),
  jurisdictionId: s.id(),
  termStart: s.nullable(s.date()),
  termEnd: s.nullable(s.date()),
});

export const PublicAction = rw(
  {
    officialId: s.nullable(s.id()),
    institution: s.text(1, 200),
    actionType: s.enum(ACTION_TYPES),
    date: s.date(),
    authority: s.text(1, 400),
    description: s.text(1, 800),
    claimIds: idList({ min: 1, max: 20 }),
    attributionCategory: s.enum(ATTRIBUTION),
    attributionRationale: s.text(1, 800),
    counterevidence: s.array(s.text(1, 500), { max: 20 }),
    otherRelevantActors: s.array(s.text(1, 200), { max: 20 }),
    uncertainty: uncertainty(),
    correctionChannel: s.text(1, 300),
  },
  (v, p, i, fail) => {
    if (v.attributionCategory === 'outcome_during_tenure' && v.actionType !== 'outcome_observed') fail('actionType', 'an outcome during tenure must be recorded as outcome_observed, not as an action by the official');
    if (v.actionType === 'outcome_observed' && v.attributionCategory !== 'outcome_during_tenure' && v.attributionCategory !== 'unclear_contested') fail('attributionCategory', 'an observed outcome cannot be attributed as a directly documented action or contribution');
    if (v.attributionCategory === 'directly_documented_action' && v.counterevidence.length === 0 && v.otherRelevantActors.length === 0) fail('counterevidence', 'state counterevidence or other relevant actors (use an explicit "none identified in sources checked" entry if applicable)');
  },
);

export const PublicCommitment = rw({
  statement: s.text(1, 1000), // exact public statement
  speakerOfficialId: s.id(),
  speakerRole: s.text(1, 200),
  statedOn: s.date(),
  sourceId: s.id(),
  quotationContext: s.text(1, 600),
  scope: s.text(1, 500),
  deadline: s.nullable(s.date()),
  fulfillmentCriteria: s.array(s.text(1, 300), { min: 1, max: 12 }),
  authorityOrDependency: s.text(1, 500),
  relatedActionIds: idList({ max: 30 }),
  claimIds: idList({ min: 1, max: 20 }),
});

export const CommitmentAssessment = rw(
  {
    commitmentId: s.id(),
    status: s.enum(COMMITMENT_STATUSES),
    asOf: s.date(),
    summary: s.text(1, 1000),
    searchedProviderIds: idList({ max: 30 }),
    searchScope: s.text(1, 800),
    notFoundOrMissing: s.array(s.text(1, 400), { max: 20 }),
    evidenceActionIds: idList({ max: 30 }),
    evidenceClaimIds: idList({ max: 30 }),
    alternativeExplanations: s.array(s.text(1, 500), { max: 20 }),
    counterevidence: s.array(s.text(1, 500), { max: 20 }),
    responsibleInstitution: s.text(1, 200),
    responseChannel: s.text(1, 300),
    uncertainty: uncertainty(),
    humanReviewRequired: s.boolean(),
  },
);
