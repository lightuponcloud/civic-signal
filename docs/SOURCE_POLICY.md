# Source policy

Everything on the site comes from a retrieved source through the pipelines in `research/`. Nothing is typed in by hand, and nothing is asserted that the retrieved text does not support.

## Rules

- A documented event or machine-read report is shown only if its quoted sentence occurs word for word in a document the code retrieved. The retrieval time, method, archive snapshot (if any) and a sha256 of the document are recorded in a sidecar.
- Sources that block automated access are skipped or read from an archived copy with its snapshot date. Access controls and bot checks are never bypassed.
- Missing data (feed outages) is excluded and flagged, never filled in.
- Article text is never stored or redistributed: only a summary, a quote of at most 300 characters and the link.
- Summaries pass the language lint: no accusations, inferred motive, sole causation or partisan calls to action.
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
| News articles linked from GDELT events (SOURCEURL) | Overnight machine reading (research/reader/) | Polite HTTP GET | robots.txt honoured, one request per host every 3 s, descriptive User-Agent, public hosts only. Challenge pages, paywalls and 4xx/5xx responses are skipped. Article text is never stored or redistributed; only a summary, a verified quote of at most 300 characters and the link are kept. |
| Federal Register API, GOV.UK search API, Congress.gov API | Candidate sources for future landmark sets | Open APIs | Reachable from the server; not yet used. |

Not usable without getting past an access control: iaea.org pages, congress.gov pages, parliament.uk pages and iranwatch.org. Do not try.