# Instructions for AI agents working in this repository

This is a plain static HTML/JavaScript project (no Node.js, no Python, no build step). You update it by editing files and committing. Follow these rules exactly; they implement the project's evidence and safety policy.

## What you may do

- Add or edit records in `data/reviewed/*.js` (object literals using the helpers in `data/reviewed/_helpers.js`).
- Edit code in `site/js/`, `tools/pipeline/`, `tests/`, docs and CSS.
- Regenerate the snapshot with `tools\publish.ps1` and run `tools\run-tests.ps1`.

## What you must not do

- **Never invent real-world records**: no real people, quotes, votes, budgets, treaties, conflicts or sources. Anything you are not given or cannot cite from a retrieved document stays out. Fixtures stay clearly synthetic (`.invalid` URLs, fictional entities). Real data is welcome and is the point of the live layer, but it must come from a retrieved source through the pipeline; you never type it in.
- **Never mark your own work reviewed.** Records you author must have `author: { type: 'model' }` and `reviewStatus: 'pending_review'`. Never create `ReviewDecision` records, never set `approved`, never set `dataClass: 'live'` without a human-provided source retrieval and review.
- Never enable a provider (`providerStatus: 'enabled'`), fill `verifiedOn`, `termsUrl`, `apiOrDownloadUrl` or `checks` unless a human maintainer has verified them and told you the values. Never weaken `HARD_BLOCKED_PROVIDERS`, the language lint, the citation rules or the publication gate to make a test pass.
- Never put API keys, tokens or secrets anywhere in the repository. Credentials are referenced by variable *name* only.
- Never add network calls to browser code, external scripts, trackers or fonts (the CSP forbids them).
- Never write accusations, inferred motive, sole causation or voting advice. Use action-specific wording ("introduced", "voted for", "signed") and scoped statements ("in the sources checked as of YYYY-MM-DD").
- Never use Game Lab output as evidence anywhere in the real-world records.

## Required workflow for every change

1. Make the edit.
2. `powershell -ExecutionPolicy Bypass -File tools\publish.ps1` and read the output. Integrity errors must be zero; withheld records must be ones you expect (pending review, not yet approved).
3. `powershell -ExecutionPolicy Bypass -File tools\run-tests.ps1`. All suites must pass. Fix the cause, not the test.
4. Commit `data/reviewed/`, `tests/fixtures/published/` and any code together, on a branch, with a message stating what changed and which sources support it. Open a pull request; do not push to `main`.

## Evidence rules for any new real-world record

- Every fact claim needs a `Source` (publisher, title, publication date, URL, retrieval timestamp) and a short excerpt (max 300 characters) it is entailed by. Headlines are discovery leads only.
- Commitment assessments report what the reviewed records show and what was searched; "not found" never means "did not happen".
- Strategic-pattern assessments need cited claims for every met/not-met criterion, alternatives, missing facts and counterevidence, and must abstain when evidence is thin. No numeric payoffs.
- Forecasts need a resolvable question, deadline, resolution rule, indicators linked to watch signals, and append-only revisions.
- Corrections are new `Correction` records; never edit history away.

See `docs/SOURCE_POLICY.md` and `docs/ARCHITECTURE.md`.

## The live data layer (behaviour KPIs, organizations, landmark events)

Real, machine-derived data lives in `site/data/live/` and is produced by `research/` (see `research/README.md`). It is separate from the reviewed evidence store, labeled machine-derived on the site, and never promoted into it.

You may: edit `research/*.py`, `config/organizations.json`, the landmark manifest and event files in `data/landmarks/`, and the live pages and tests.

You must not:
- Type a number, date, quote or status into any `site/data/live/*.json` file. These files are outputs; regenerate them with the scripts.
- Set a landmark event's `status` or `bestTier` by hand. `research/landmarks.py` computes them, and an event is `verified_quote` only if every quoted excerpt appears word for word in a document the script retrieved. Do not paraphrase inside a quote.
- Write a landmark title that states a motive, guilt or justification, or that presents one party's claim as fact. Attribute claims ("Iran informs the UN that ...").
- Get around a bot check or access control. Use open interfaces (APIs, symbol-lookup services, archived copies) and record how each document was retrieved. If a source cannot be reached that way, leave the event as a lead.
- Publish data that fails `research/validate_live.py` or the test suite, or weaken either to make data pass.
- Add a "shadow of the future" number until it is built from treaty and institutional data and backtested.
- Loosen the reader's checks (esearch/reader/read_news.py: verbatim quote, both countries named in the quote, summary supported by the quote, language rules, robots.txt, public-host guard) to get more reports. Precision matters more than volume. Never store article text.
- Edit, add or remove files in data/gemini/runs/, or register a run you wrote yourself. A run is Gemini's answer exactly as pasted by the maintainer; items are verified by esearch/gemini/ingest.py, never by hand.
