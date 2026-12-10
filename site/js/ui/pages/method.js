import { h, ul } from '../dom.js';
import { pageHeader } from '../components.js';

export function render() {
  return h('div', null,
    pageHeader('Method and limits', 'How evidence is handled, what the labels mean, and what this site cannot do.', null),
    h('h2', null, 'Evidence rules'),
    ul([
      'Every consequential factual claim links to a source record with publisher, title, publication date, URL, retrieval timestamp and the exact short excerpt it supports.',
      'Primary records (legislation, roll calls, gazettes, budgets, court records, treaty texts, depositary records) are preferred. Reporting is secondary context.',
      'Headlines are discovery signals only. No attribution or forecast claim rests on a headline alone.',
      'Responsibility uses explicit categories: directly documented action, documented contribution, outcome occurred during tenure, unclear/contested. Timing and office-holding are not causation.',
      'If evidence is insufficient the site says "unknown", "not verified" or "not covered by current sources".']),
    h('h2', null, 'Behaviour measures (updated nightly)'),
    ul([
      'Source: GDELT daily event files. Events are coded by machine from news reports, with no human review of individual events. Counts reflect media attention as well as behaviour.',
      'A country\u2019s weekly move toward another country is the average friendliness (Goldstein score) of its events toward that country; positive counts as cooperation. Every measure is a trailing 52-week figure, computed by the same code for every country.',
      'Definitions are fixed in the repository before results are read; any change is a visible commit.',
      'Weeks with missing data (GDELT outages) are excluded and flagged on the charts. They are never filled in.',
      'Projections pull each value toward its own long-run average, or assume no change, whichever was more accurate in past tests. The shaded ranges are the model\u2019s own past errors. They are not predictions of particular events.',
      'Documented events are shown only if the quoted sentence appears word for word in a document we retrieved. When a publisher blocks automated access we read an archived copy and say so. Secondary sources are labelled and never used alone.',
      'Recent reports are found by language models: a local model overnight, or Gemini queried by a maintainer for a date range. Code then retrieves each page. A report is shown only if its quoted sentence appears word for word on the page, names both countries and supports the one-line summary. No person reviews them. They show what an outlet or an official said happened and are not verdicts.',
      'Organization results compare how members treat each other with how the same members treat outsiders. They are associations, not proof of cause.',
      'Not measured yet: the shadow of the future (how far ahead countries have committed themselves). A proxy built from event counts pointed the wrong way, so it is not shown.',
      'These measures describe what countries did, not why. They are not verdicts on intent, legitimacy or whether an action was justified.']),
    h('h2', null, 'Language'),
    ul(['Action-specific wording is used ("introduced", "voted for", "signed", "implemented").', 'Insults, inflammatory labels, accusations of deception or corruption, and inferred motives are blocked by an automated language check and by review.', 'A mismatch between a statement and later records is reported as a comparison with the sources checked as of a date.']),
    h('h2', null, 'Review and corrections'),
    ul(['Sensitive and high-impact content (attribution, commitment assessments, strategic-pattern interpretations, treaty-gap claims, forecasts) is published only after an approved review by a human who is not the author. Model output can only propose.', 'An approval is bound to the exact record content; any later edit requires re-review.', 'Corrections are append-only. Earlier published versions stay visible in the history.']),
    h('h2', null, 'Strategic patterns'),
    ul(['A lens is a vocabulary for structure, not a diagnosis. The tool may abstain.', 'No numeric payoffs are invented. Incentives are labelled as sourced facts or analytical estimates.', 'A fit indicator counts criteria supported by cited evidence. It is not a probability.']),
    h('h2', null, 'Forecasts'),
    ul(['Each forecast has a precise question, outcome definition, deadline, resolution rule and revision history.', 'A numeric probability is shown only with a stated method; otherwise confidence is qualitative or labelled as uncalibrated model output.', 'Unresolved outcomes stay unresolved. Calibration is not claimed from small samples.']),
    h('h2', null, 'Game Lab'),
    ul(['The Game Lab is a separate module with its own records (GameScenario, GameRun) stored only in this browser. Its results never feed assessments, forecasts or the knowledge tree\'s evidence links.']),
    h('h2', null, 'Limits'),
    ul(['This site cannot prevent deception, determine intent, or replace independent reporting.', 'Coverage is limited to the sources listed in the coverage manifest and is never claimed to be global.', 'The evidence-library snapshots are versioned and dated, and are not live monitoring. The behaviour measures are recomputed nightly.']),
    h('h2', null, 'Reporting a correction'),
    h('p', null, 'Open an issue in the project repository using the correction template (see README). Include the record id, what you believe is wrong, and a source.'));
}
