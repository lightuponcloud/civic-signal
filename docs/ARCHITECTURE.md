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
                         tests/fixtures/published/*.json   (versioned snapshot of the synthetic test records; not deployed)
                                    v
                         static site (GitHub Pages) - re-validates every record on load
```

Raw, reviewed and published stores are separate directories. The site only reads `tests/fixtures/published/`.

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

## Live layer

The behaviour layer is separate from the reviewed evidence store. It is produced automatically, labeled machine-derived on every page, and never promoted into the reviewed store.

```
server cron (research/nightly.sh)
  GDELT daily event files  ->  aggregate.py  ->  kpi.py, orgs.py   ->  site/data/live/kpis.json, orgs.json
  open document interfaces ->  landmarks.py  (quote verification)  ->  site/data/live/landmarks.json
  validate_live.py (gate)  ->  push to the orphan branch `live-data`
GitHub Actions (pages.yml): checkout main + overlay live-data/site/data/live -> run all tests -> deploy site/
Browser: loads the JSON, re-validates it (site/js/schemas/live.js), draws every chart as SVG, offers the numbers as tables
```

- **KPIs** (`research/kpi.py`): six measures per country over trailing 52-week windows; weeks with fewer than four days of data are excluded and reported as gaps. Projections: damped mean reversion or persistence, chosen per measure by rolling-origin backtest; intervals are empirical quantiles of the out-of-sample errors.
- **Organizations** (`research/orgs.py`): membership from Wikidata (CC0) at run time; the insider premium (within-country contrast) and accession event studies, with intervals from resampling partner or member countries. Associations, not proven effects.
- **Landmark events** (`research/landmarks.py`): each source is retrieved through an open interface (direct URL, UN document symbol API, UK Parliament data API, Wikipedia revision, or an Internet Archive copy when the publisher blocks scripts). A sidecar records URL, retrieval time and method, archive snapshot, sha256 and tier. An event is `verified_quote` only if every quoted excerpt occurs word for word in the retrieved text.
- **Machine-read reports** (esearch/reader/read_news.py): a local Qwen3-VL-8B-Instruct model (GPU, versions pinned to the operator's existing environment) reads yesterday's articles about the watched country pairs and lists documented actions. Code, not the model, decides what is kept: the quote must occur word for word in the fetched article, must itself name both countries, and the summary must be supported by it (at least 70% of its content words) and pass the language rules. Fetching honours obots.txt, refuses non-public hosts and never bypasses challenge pages or paywalls. Only the summary, a quote of at most 300 characters, the article URL and title, and hashes are stored.
- **Gemini runs** (esearch/gemini/): a maintainer asks Gemini for a date range with a saved prompt and stores the JSON answer unchanged (data/gemini/runs/, with state.json remembering the last checked date). The nightly job retrieves each item's page and applies the same checks as the article reader. Gemini's output is never trusted: wrong links and invented quotes are rejected because the page is fetched and the sentence must be found on it.
- **What-if model** (site/js/lib/whatif.js, input site/data/live/dyads.json): for each busy pair, how often each side was cooperative next week after each of the four joint states of the week before, over the last three years and over the whole record. The browser replays 52 weeks from the pair's current state (exact Markov chain for the strategy grid, 1,500 seeded simulations with Beta-sampled reactions for the ranges). It is a scenario model of media-coded behavior, not a forecast; Game Lab stays a separate, simulation-only module that never reads real data.
- **Three gates** stop bad data: `validate_live.py` on the server, schema validation in the browser, and the full test suite in the deploy workflow.