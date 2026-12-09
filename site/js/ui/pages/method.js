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
    ul(['This site cannot prevent deception, determine intent, or replace independent reporting.', 'Coverage is limited to the sources listed in the coverage manifest and is never claimed to be global.', 'Snapshots are versioned and dated; they are not live monitoring.']),
    h('h2', null, 'Reporting a correction'),
    h('p', null, 'Open an issue in the project repository using the correction template (see README). Include the record id, what you believe is wrong, and a source.'));
}
