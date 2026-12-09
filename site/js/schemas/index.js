// Collection registry for published real-world data. Simulation schemas are deliberately NOT here.
import { SourceProvider, Source, Claim, ReviewDecision, Correction } from './evidence.js';
import { Official, PublicAction, PublicCommitment, CommitmentAssessment } from './accountability.js';
import { CountryOrEntity, EntityCrosswalk, Agreement, ConflictRecord, CoverageAssessment } from './agreements.js';
import { StrategicCase, PatternAssessment, PatternEvidence } from './patterns.js';
import { WatchSignal, Forecast, ForecastRevision, Resolution } from './forecasts.js';
import { KnowledgeNode, KnowledgeEdge } from './knowledge.js';

export const COLLECTIONS = {
  providers: SourceProvider, sources: Source, claims: Claim, officials: Official, actions: PublicAction,
  commitments: PublicCommitment, commitmentAssessments: CommitmentAssessment, entities: CountryOrEntity,
  crosswalks: EntityCrosswalk, agreements: Agreement, conflicts: ConflictRecord, coverageAssessments: CoverageAssessment,
  strategicCases: StrategicCase, patternAssessments: PatternAssessment, patternEvidence: PatternEvidence,
  watchSignals: WatchSignal, forecasts: Forecast, forecastRevisions: ForecastRevision, resolutions: Resolution,
  knowledgeNodes: KnowledgeNode, knowledgeEdges: KnowledgeEdge, reviewDecisions: ReviewDecision, corrections: Correction,
};

// Collections whose content is sensitive/high-impact: live records need an approved, hash-bound human review to publish.
export const SENSITIVE_COLLECTIONS = new Set([
  'actions', 'commitmentAssessments', 'patternAssessments', 'coverageAssessments', 'forecasts', 'forecastRevisions',
  'resolutions', 'knowledgeEdges', 'watchSignals', 'agreements', 'conflicts', 'corrections',
]);

export const COLLECTION_NAMES = Object.keys(COLLECTIONS);
