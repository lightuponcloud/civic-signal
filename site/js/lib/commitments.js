// Commitment assessment rules: careful statuses, scoped wording, no inferred intent.
import { lintLanguage } from './language.js';

export const CONSEQUENTIAL = new Set(['record does not show fulfillment', 'contradicted by cited record', 'disputed']);
const ABSENCE_AS_FACT = /\b(never (happened|occurred|delivered|funded)|did not (happen|occur)|failed to|broke (the|their|his|her) promise|reneged|abandoned)\b/i;

export function checkCommitmentAssessment(a, commitment) {
  const problems = [];
  const add = (m) => problems.push(m);
  switch (a.status) {
    case 'not yet due':
      if (!commitment.deadline) add('"not yet due" requires a stated deadline');
      else if (commitment.deadline <= a.asOf) add('"not yet due" cannot be used once the stated deadline has passed');
      break;
    case 'evidence of fulfillment':
    case 'partially evidenced':
      if (a.evidenceActionIds.length === 0 || a.evidenceClaimIds.length === 0) add(`"${a.status}" needs linked actions and claims`);
      break;
    case 'record does not show fulfillment':
      if (a.searchedProviderIds.length === 0 || !a.searchScope) add('state which sources were searched');
      if (a.notFoundOrMissing.length === 0) add('list what was searched for and not found');
      if (!/(as of \d{4}-\d{2}-\d{2}|sources checked|reviewed record)/i.test(a.summary)) add('summary must be scoped (e.g. "in the sources checked as of YYYY-MM-DD")');
      break;
    case 'contradicted by cited record':
      if (a.evidenceClaimIds.length === 0) add('"contradicted by cited record" must cite the contradicting record');
      if (a.counterevidence.length === 0 && a.alternativeExplanations.length === 0) add('document alternative explanations or counterevidence considered');
      break;
    case 'disputed':
      if (a.counterevidence.length + a.alternativeExplanations.length === 0) add('"disputed" needs the competing accounts');
      break;
    case 'unable to assess':
      if (a.notFoundOrMissing.length === 0) add('explain what is missing');
      break;
    default: break;
  }
  if (CONSEQUENTIAL.has(a.status) && !a.humanReviewRequired) add('consequential or contested assessments require human review');
  if (ABSENCE_AS_FACT.test(a.summary) && (a.status === 'record does not show fulfillment' || a.status === 'unable to assess')) add('absence in a limited source set must not be written as "did not happen"');
  for (const f of lintLanguage(a.summary)) add(`language: ${f.rule} ("${f.match}") - ${f.why}`);
  return { ok: problems.length === 0, problems };
}

export function standardMismatchWording({ what, sourcesChecked, asOf }) {
  return `The reviewed record does not show ${what} in the sources checked (${sourcesChecked}) as of ${asOf}. This does not establish that it did not occur, and it says nothing about intent.`;
}
