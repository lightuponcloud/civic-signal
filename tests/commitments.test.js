import { describe, it, expect } from './harness.js';
import { checkCommitmentAssessment, standardMismatchWording } from '../site/js/lib/commitments.js';
import { lintLanguage, lintRecord, LINT_FIELDS } from '../site/js/lib/language.js';
import { reviewed, clone, find } from './util.js';

const base = () => { const d = reviewed(); return { d, c: find(d.commitments, 'pc_fx_permits'), a: clone(find(d.commitmentAssessments, 'ca_fx_permits')) }; };

describe('commitment status handling', () => {
  it('accepts the synthetic fixture assessments', () => {
    const d = reviewed();
    for (const a of d.commitmentAssessments) expect(checkCommitmentAssessment(a, find(d.commitments, a.commitmentId)).problems).toEqual([]);
  });
  it('"not yet due" is invalid once the deadline has passed or when none was stated', () => {
    const { c, a } = base();
    a.status = 'not yet due';
    expect(checkCommitmentAssessment(a, c).ok).toBe(false); // deadline 2026-03-31 < asOf
    expect(checkCommitmentAssessment(a, { ...c, deadline: null }).problems.join(' ')).toContain('requires a stated deadline');
  });
  it('"evidence of fulfillment" and "partially evidenced" need linked actions and claims', () => {
    const { c, a } = base();
    a.status = 'evidence of fulfillment'; a.evidenceActionIds = [];
    expect(checkCommitmentAssessment(a, c).ok).toBe(false);
  });
  it('"record does not show fulfillment" must name sources searched, what is missing, and be scoped by date', () => {
    const { c, a } = base();
    a.notFoundOrMissing = [];
    expect(checkCommitmentAssessment(a, c).ok).toBe(false);
    const b = base().a; b.summary = 'The permit target is not shown in the records.';
    expect(checkCommitmentAssessment(b, c).problems.join(' ')).toContain('scoped');
  });
  it('absence in a limited source set must not be written as "did not happen"', () => {
    const { c, a } = base();
    a.summary = 'In the sources checked as of 2026-12-01, the Ministry failed to deliver and it never happened.';
    expect(checkCommitmentAssessment(a, c).problems.join(' ')).toContain('did not happen');
  });
  it('consequential or contested statuses require human review', () => {
    const { c, a } = base();
    a.humanReviewRequired = false;
    expect(checkCommitmentAssessment(a, c).problems.join(' ')).toContain('human review');
  });
  it('"contradicted by cited record" must cite the record and the alternatives considered', () => {
    const { c, a } = base();
    a.status = 'contradicted by cited record'; a.evidenceClaimIds = []; a.counterevidence = []; a.alternativeExplanations = [];
    expect(checkCommitmentAssessment(a, c).problems.length).toBeGreaterThan(1);
  });
  it('the standard mismatch wording is scoped and disclaims intent', () => {
    const t = standardMismatchWording({ what: 'the promised funding', sourcesChecked: 'budget sources', asOf: '2026-12-01' });
    expect(t).toContain('does not show');
    expect(t).toContain('says nothing about intent');
    expect(lintLanguage(t)).toEqual([]);
  });
});

describe('non-defamatory language handling', () => {
  const bad = ['The minister cheated the public.', 'He is a liar and a crook.', 'This was deliberate deception.', 'The ministry lied about funding.', 'Corrupt officials diverted the money.', 'They knowingly broke the promise.', 'You should vote them out.', 'This proves intent.', 'The official will lie again.', 'The delay was solely due to the minister.'];
  for (const t of bad) it(`flags: ${t}`, () => expect(lintLanguage(t).length).toBeGreaterThan(0));

  const good = ['The reviewed record does not show the promised funding in the budget sources checked as of 2026-12-01.', 'The Minister signed an order on 2026-03-02.', 'This does not prove intent and cannot establish deception.', 'The audit describes an incentive structure; it does not show that anyone acted on it.', 'The line lies within the enacted budget.'];
  for (const t of good) it(`allows: ${t}`, () => expect(lintLanguage(t)).toEqual([]));

  it('allows verbatim quotations in fields that legitimately quote sources', () => {
    expect(lintLanguage('The paper said "the minister lied" in a headline.', { allowQuotedIn: true })).toEqual([]);
    expect(lintLanguage('The paper said "the minister lied" in a headline.').length).toBeGreaterThan(0);
  });
  it('all published text fields in the fixtures pass the lint', () => {
    const d = reviewed();
    for (const [name, fields] of Object.entries(LINT_FIELDS)) for (const rec of d[name]) expect(lintRecord(rec, fields)).toEqual([]);
  });
  it('watch signals contain no partisan calls to action', () => {
    for (const s of reviewed().watchSignals) expect(lintLanguage(JSON.stringify(s))).toEqual([]);
  });
});
