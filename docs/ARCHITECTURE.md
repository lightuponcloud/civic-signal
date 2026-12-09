# Architecture

## Data flow

```
 source providers (candidates; none enabled)      maintainers / model proposals
              |                                              |
              v                                              v
   data/raw/            raw ingestion snapshots        proposals (author.type = model,
   (never deployed)     id, checksum, release,         reviewStatus = pending_review)
              |         retrieval time, transform v.             |
              +---------------------+----------------------------+
                                    v
                         data/reviewed/  (reviewed store)
                         records + ReviewDecision + Correction
                                    |
                    tools/pipeline/publish.js (runs in a browser)
                       1. schema + integrity + language + citation checks
                       2. gap detector generates CoverageAssessments
                       3. publication gate (review, hash-bound approval, provider gate, dependency closure)
                       4. corrections applied append-only (history kept)
                       5. coverage manifest + review queue + withheld list
                       6. secret scan (refuses to emit on a hit)
                                    v
                         site/data/published/*.json   (versioned, committed)
                                    v
                         static site (GitHub Pages) - re-validates every record on load
```

Raw, reviewed and published stores are separate directories. The site only reads `site/data/published/`.

## Namespaces

`real_world` records (evidence, claims, forecasts, patterns) and `simulation` records (`GameScenario`, `GameRun`, `GameStrategy`) have different schemas, different modules and different storage. The Game Lab cannot import real-world modules, real-world modules cannot import the Game Lab, simulation records are never published, and a test enforces this on the import graph. The only link is a knowledge-tree node of kind `game_achievement`, which is forced to be `simulated` and can never carry an empirical edge.

## Entities

`SourceProvider` (registry entry), `Source` (evidence document), `Claim`, `Official`, `PublicAction`, `PublicCommitment`, `CommitmentAssessment`, `CountryOrEntity` (+ `EntityCrosswalk`), `Agreement`, `ConflictRecord`, `CoverageAssessment`, `StrategicCase`, `PatternAssessment`, `PatternEvidence`, `WatchSignal`, `Forecast`, `ForecastRevision`, `Resolution`, `KnowledgeNode`, `KnowledgeEdge`, `ReviewDecision`, `Correction`, plus `GameScenario`, `GameRun`, `GameStrategy` in the simulation namespace.

Naming note: the task's `Source` is split into `SourceProvider` (registry, capabilities, terms) and `Source` (a retrievable document used as evidence), because they have different fields and lifecycles.

Schemas are strict: unknown fields are rejected. `PatternAssessment` has deliberately no numeric payoff field; preferences are ordinal orderings labelled as sourced fact or analytical estimate.

## Gates

- **Language lint** (`site/js/lib/language.js`): intent/deception/corruption terms, inflammatory labels, sole causation, certainty overreach, partisan calls to action; negation-aware.
- **Citation rules** (`site/js/lib/evidence.js`): known sources, complete source metadata, no headline-only support.
- **Pattern evaluator** (`site/js/lib/patterns.js`): required criteria per lens; contradicted criteria cap at weak fit; unknowns cap at candidate; too many unknowns force abstention; estimate-only support cannot exceed candidate; PD preference orderings are cross-checked.
- **Provider gate** (`tools/pipeline/providers.js`): status, four verification checks, verification age, terms-changed pause, redistribution, public display, discovery-only, credentials present, hard block for ACLED and SIPRI.
- **Publication gate** (`tools/pipeline/gate.js`): fixtures must be `synthetic_fixture`; live records need `approved` plus a matching, human, non-author `ReviewDecision` bound to the record's SHA-256; source records inherit their provider's gate; anything depending on a withheld record is withheld.
- **Access control** (`tools/pipeline/access.js`): browser read-only; models propose only; reviewers cannot approve their own work; provider enablement needs a human maintainer.

## Reproducibility

Snapshot ids derive from the content hash. The publisher is deterministic for fixed inputs and `now`. Ingestion snapshots are idempotent (id from checksum). Retry/backoff and rate limiting utilities are tested but not yet wired to any live adapter.
