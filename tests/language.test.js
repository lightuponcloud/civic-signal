import { describe, it, expect } from './harness.js';
import { lintLanguage } from '../site/js/lib/language.js';

describe('non-defamatory language handling', () => {
  const bad = ['The minister cheated the public.', 'He is a liar and a crook.', 'This was deliberate deception.', 'The ministry lied about funding.', 'Corrupt officials diverted the money.', 'They knowingly broke the promise.', 'You should vote them out.', 'This proves intent.', 'The official will lie again.', 'The delay was solely due to the minister.'];
  for (const t of bad) it(`flags: ${t}`, () => expect(lintLanguage(t).length).toBeGreaterThan(0));

  const good = ['The reviewed record does not show the promised funding in the budget sources checked as of 2026-12-01.', 'The Minister signed an order on 2026-03-02.', 'This does not prove intent and cannot establish deception.', 'The audit describes an incentive structure; it does not show that anyone acted on it.', 'The line lies within the enacted budget.'];
  for (const t of good) it(`allows: ${t}`, () => expect(lintLanguage(t)).toEqual([]));

  it('allows verbatim quotations in fields that legitimately quote sources', () => {
    expect(lintLanguage('The paper said "the minister lied" in a headline.', { allowQuotedIn: true })).toEqual([]);
    expect(lintLanguage('The paper said "the minister lied" in a headline.').length).toBeGreaterThan(0);
  });
});
