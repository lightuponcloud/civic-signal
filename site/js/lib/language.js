// Language safety lint for analysis/summary text (not for verbatim quotations).
// Blocks intent/guilt inference, inflammatory labels, and partisan calls to action.

const RULES = [
  { id: 'intent_or_deception', re: /\b(cheat(s|ed|ing)?|lied|liar|liars|lying|deceiv\w*|deceit\w*|dishonest\w*|mislead(s|ing)?\s+(the\s+)?public|fraud\w*|scam\w*|corrupt\w*|bribe\w*|crook\w*|con\s?artist)\b/i, why: 'implies deception, guilt or corruption; report the evidenced comparison instead' },
  { id: 'inferred_motive', re: /\b(on purpose|deliberate(ly)?|intentional(ly)?|knowingly|never\s+intended|always\s+planned|secretly|covertly)\b/i, why: 'infers intent; motive cannot be established from a promise/action mismatch or timing' },
  { id: 'inflammatory_label', re: /\b(traitor\w*|scum|idiot\w*|stupid|evil|thug\w*|puppet|regime of liars|enemy of the people|criminal\s+(government|regime|minister))\b/i, why: 'inflammatory or insulting label' },
  { id: 'sole_causation', re: /\b(solely|entirely|single-handedly|only)\s+(due to|because of|caused by|responsible for)\b/i, why: 'asserts sole causation' },
  { id: 'partisan_call_to_action', re: /\b(you should (vote|support|oppose|boycott)|(vote|support|oppose|boycott|donate to)\s+(for|against|the|this)\s+(party|candidate|government|minister|opposition)|don'?t vote|vote (them|him|her) out|time to act now|share this)\b/i, why: 'partisan call to action; this product offers neutral things to check, not voting advice' },
  { id: 'certainty_overreach', re: /\b(proves?|proven|guarantees?|certainly will|will definitely|undeniabl\w+|without a doubt)\b/i, why: 'overstates certainty; use "consistent with", "the cited record shows", or an explicit uncertainty' },
  { id: 'prediction_of_intent', re: /\b(will (lie|cheat|deceive|break (their|his|her) promise))\b/i, why: 'forecasts about a person\'s honesty or intent are out of scope' },
];

export function lintLanguage(text, { allowQuotedIn } = {}) {
  if (typeof text !== 'string') return [];
  // Remove quoted spans when the caller says this field legitimately quotes sources.
  const scan = allowQuotedIn ? text.replace(/"[^"]{0,400}"|“[^”]{0,400}”/g, ' ') : text;
  const findings = [];
  for (const r of RULES) {
    const re = new RegExp(r.re.source, 'gi');
    for (const m of scan.matchAll(re)) {
      // Negated mentions ("does not prove intent", "cannot establish deception") are the desired safe wording.
      const before = scan.slice(Math.max(0, m.index - 40), m.index);
      if (/\b(not|cannot|can't|never|no|neither|nor|without|avoid|rather than)\b[^.]*$/i.test(before)) continue;
      findings.push({ rule: r.id, match: m[0], why: r.why });
      break;
    }
  }
  return findings;
}

// Walk selected text fields of a record and collect findings.
export function lintRecord(record, fields) {
  const out = [];
  const visit = (value, path) => {
    if (typeof value === 'string') {
      for (const f of lintLanguage(value)) out.push({ ...f, path });
    } else if (Array.isArray(value)) value.forEach((x, i) => visit(x, `${path}[${i}]`));
    else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) visit(v, `${path}.${k}`);
  };
  for (const f of fields) if (f in record) visit(record[f], f);
  return out;
}

// "Iron Curtain-like" wording is only allowed on an information_isolation lens that has reached possible_fit or better.
export function lintAnalogyWording(assessment) {
  const text = JSON.stringify(assessment).toLowerCase();
  if (!text.includes('iron curtain')) return [];
  const rank = ['not_enough_evidence', 'weak_fit', 'candidate_pattern', 'possible_fit', 'reviewed_analytical_lens'];
  const ok = assessment.pattern === 'information_isolation' && rank.indexOf(assessment.status) >= 3;
  return ok ? [] : [{ rule: 'analogy_overreach', why: '"Iron Curtain-like" wording requires an information_isolation lens at possible_fit or better, supported by observable facts' }];
}

// Text fields linted per collection (fields holding quotations are excluded from linting).
export const LINT_FIELDS = {
  actions: ['description', 'attributionRationale', 'counterevidence', 'uncertainty'],
  commitmentAssessments: ['summary', 'notFoundOrMissing', 'alternativeExplanations', 'counterevidence', 'uncertainty', 'searchScope'],
  patternAssessments: ['headline', 'incentives', 'constraintsAndAuthority', 'powerAsymmetry', 'repetition', 'externalities', 'conditions', 'weakeningEvidence', 'missingFacts', 'counterevidence', 'uncertainty', 'abstentionReason', 'alternativePatterns'],
  strategicCases: ['summary'],
  forecasts: ['question', 'outcomeDefinition', 'assumptions', 'causalCaveats', 'missingFacts', 'alternativeScenarios', 'changeConditions', 'uncertainty', 'indicators'],
  watchSignals: ['title', 'plainExplanation', 'whyItMatters', 'cannotEstablish', 'uncertainty', 'neutralQuestions', 'nextCheck'],
  coverageAssessments: ['explanation', 'nearMissNotes', 'searchLimitations'],
  claims: ['text', 'uncertainty'],
  knowledgeNodes: ['summary'],
  knowledgeEdges: ['note'],
};
