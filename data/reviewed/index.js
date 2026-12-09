// The reviewed store: single entry point used by tools and tests.
import { providers } from './providers.js';
import { entities, sources, claims } from './fixtures-core.js';
import { officials, actions, commitments, commitmentAssessments, corrections } from './fixtures-accountability.js';
import { agreements, crosswalks, conflicts } from './fixtures-agreements.js';
import { strategicCases, patternAssessments, patternEvidence } from './fixtures-patterns.js';
import { forecasts, forecastRevisions, resolutions, watchSignals } from './fixtures-forecasts.js';
import { knowledgeNodes, knowledgeEdges } from './fixtures-knowledge.js';

export const reviewedData = {
  providers, sources, claims, officials, actions, commitments, commitmentAssessments, entities, crosswalks, agreements, conflicts,
  coverageAssessments: [], // generated at publish time by the gap detector
  strategicCases, patternAssessments, patternEvidence, watchSignals, forecasts, forecastRevisions, resolutions,
  knowledgeNodes, knowledgeEdges,
  reviewDecisions: [], // no human review decisions exist yet: live records cannot publish
  corrections,
};
