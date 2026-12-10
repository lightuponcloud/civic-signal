# Source policy

All providers in `data/reviewed/providers.js` are **leads** from the project owner's research summary dated 2026-12-08. None has been verified. Do not enable one until every item below is done and recorded in the registry (`verifiedOn`, `reviewer`, URLs, `checks`).

## Verification checklist (per provider)

1. Re-open the official documentation, methodology, API/download documentation and terms. Record exact URLs (`documentationUrl`, `termsUrl`, `apiOrDownloadUrl`; `null` means not verified).
2. Record separately: data exists / is accessible / can be processed / may legally be stored, redistributed and used in public analysis.
3. Record coverage (geography, language, time), granularity and key fields, update/revision model, authentication, quota and cost, attribution and redistribution requirements, known gaps and bias, permitted and prohibited uses.
4. Pin dataset release/version. Preserve codebook and citation.
5. Set `providerStatus` to `verified`, then `enabled` only after a human maintainer review. The gate refuses to publish if verification is older than 180 days or `termsChangedSinceReview` is true; re-review pauses a connector.
6. Implement an adapter (`ProviderAdapter.fetchRaw`) against the verified endpoint only. Do not scrape where terms prohibit it. Credentials go in the runner's secret store; the registry stores only the variable name.

## Provider-specific constraints enforced in code

| Provider | Constraint |
|---|---|
| UN Treaty Collection / MTDSG, UNTS, InforMEA | `manual-review` / link-out only until automated reuse is cleared. Coverage statements may name them only when enabled and verified, and only for their verified scope (UN-SG-deposited instruments; participating environmental agreements). |
| UCDP | Version-pinned datasets; a maintainer may import a manually downloaded snapshot (`manualImport`). Thresholds from one UCDP product are not generalized. |
| COW | Entity mappings only via reviewed crosswalk records. |
| World Bank | Contextual series only; never converted to causal claims. |
| Congress.gov | US-only; API key from runner secrets (`CONGRESS_API_KEY`). |
| GDELT | Discovery-only. Output can only become unverified leads. |
| UN Comtrade, SIPRI, ACLED | Optional. SIPRI and ACLED are hard-blocked from public display by id until written terms permit it (changing the registry alone cannot unblock them; a code change and review are needed). |
| National portals | One declared jurisdiction at a time, after portal, language, coverage, cadence, identifiers and terms review. |

## Conflict datasets

Each dataset is shown with its own name, release, definition, threshold and time span. Counts from different datasets are never added or ranked (`combineCounts` throws). No country is labelled inherently conflict-prone. Actor IDs and labels are preserved; mapping to present-day entities lives in reviewed `EntityCrosswalk` records and may be `contested` or `unresolved`.

## Excerpts

Store short excerpts only (max 300 characters) and link to the source. Respect each source's terms; do not bypass paywalls or access controls.

## Automated sources for the live layer

These are used by `research/` only, never by browser code. All are reachable without getting past a bot check; if a source blocks scripts, we use an archived copy and record the snapshot, or leave the event as a lead.

| Source | Used for | Access | Notes |
|---|---|---|---|
| GDELT 1.0 daily event files (`data.gdeltproject.org/events`) | Behaviour KPIs, organization comparison | Plain HTTPS download, one file per day | Machine-coded news events. GDELT has no data for 24 days (see `research/REPORT.md`); they are excluded, never filled. The DOC API rate-limits this server (HTTP 429) and is not used. |
| UN Official Document System symbol API (`documents.un.org/api/symbol/access`) | UN documents by symbol (S/RES, S/PV, S/YYYY/NNN) | Open API | Record pages on digitallibrary.un.org are bot-protected; the API is not. |
| IAEA document PDFs (`iaea.org/sites/default/files/govYYYY-N.pdf`) | IAEA Board reports | Direct URL | Predictable names. The site's HTML pages block scripts. |
| Internet Archive (availability API, `id_` snapshots) | Pages of publishers that block scripts (congress.gov, consilium.europa.eu, IAEA INFCIRC) | Open API | The snapshot timestamp is recorded and the quote is checked against that dated copy. |
| UK Parliament Linked Data API (`lda.data.parliament.uk`) | Commons Library briefing abstracts | Open API (Open Parliament Licence) | The briefing PDFs and pages block scripts; the API does not. |
| Wikipedia (MediaWiki API) | Secondary source for dates and names | Open API (CC BY-SA) | Pinned to a revision id; events that rest on it are marked `mixed` or `secondary`. |
| Wikidata SPARQL | Organization membership and accession dates | Open API (CC0) | Start dates are incomplete for some organizations; this is reported per organization. |
| News articles linked from GDELT events (SOURCEURL) | Overnight machine reading (esearch/reader/) | Polite HTTP GET | obots.txt honoured, one request per host every 3 s, descriptive User-Agent, public hosts only. Challenge pages, paywalls and 4xx/5xx responses are skipped. Article text is never stored or redistributed; only a summary, a verified quote of at most 300 characters and the link are kept. |
| Federal Register API, GOV.UK search API, Congress.gov API | Candidate sources for future landmark sets | Open APIs | Reachable from the server; not yet used. |

Not usable without getting past an access control: iaea.org pages, congress.gov pages, parliament.uk pages and iranwatch.org. Do not try.