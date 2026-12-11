# Instructions for AI agents working in this repository

This is a plain static HTML/JavaScript site (no Node.js, no build step) with a server-side Python pipeline in `research/`. You update it by editing files and committing. Follow these rules exactly; they implement the project's evidence and safety policy.

## What you may do

- Edit code in `site/js/`, `site/css/`, `research/`, `tests/`, `docs/` and the landmark manifest and event files in `data/landmarks/`.
- Add a Game Lab strategy (see `docs/ADD_A_STRATEGY.md`).
- Run `tools\run-tests.ps1` (Windows) or `tools/run-tests.sh` and read the output.

## What you must not do

- **Never invent real-world data**: no real people, quotes, votes, budgets, treaties, conflicts, statuses or sources. Anything you are not given or cannot cite from a retrieved document stays out. Real data is the point of the live layer, but it must come from a retrieved source through the pipeline; you never type it in.
- Never put API keys, tokens or secrets anywhere in the repository.
- Never add network calls to browser code (other than same-origin reads of `site/data/live/`), external scripts, trackers or fonts: the Content-Security-Policy forbids them.
- Never write accusations, inferred motive, sole causation or voting advice. Use action-specific wording ("introduced", "voted for", "signed") and scoped statements ("in the sources checked as of YYYY-MM-DD").
- Never use Game Lab output as evidence about real countries, and never let Game Lab code import real-world code or the other way round. Only the router (`site/js/main.js`) composes them. A test enforces this.

## Required workflow for every change

1. Make the edit.
2. Run the tests. Both suites must pass. Fix the cause, not the test.
3. Commit on a branch with a message that says what changed and which sources support it, and open a pull request; do not push to `main` unless the maintainer asks you to.

## The live data layer (behaviour KPIs, organizations, landmark events, reports)

Real, machine-derived data lives in `site/data/live/` and is produced by `research/` (see `research/README.md`). It is labeled machine-derived on the site.

You may edit `research/*.py`, `config/organizations.json`, the landmark manifest and event files in `data/landmarks/`, and the live pages and tests.

You must not:
- Type a number, date, quote or status into any `site/data/live/*.json` file. These files are outputs; regenerate them with the scripts.
- Set a landmark event's `status` or `bestTier` by hand. `research/landmarks.py` computes them, and an event is `verified_quote` only if every quoted excerpt appears word for word in a document the script retrieved. Do not paraphrase inside a quote.
- Write a landmark title that states a motive, guilt or justification, or that presents one party's claim as fact. Attribute claims ("Iran informs the UN that ...").
- Get around a bot check or access control. Use open interfaces (APIs, symbol-lookup services, archived copies) and record how each document was retrieved. If a source cannot be reached that way, leave the event as a lead.
- Publish data that fails `research/validate_live.py` or the test suite, or weaken either to make data pass.
- Add a "shadow of the future" number until it is built from treaty and institutional data and backtested.
- Loosen the reader's checks (research/reader/read_news.py: verbatim quote, both countries named in the quote, summary supported by the quote, language rules, robots.txt, public-host guard) to get more reports. Precision matters more than volume. Never store article text.
- Edit, add or remove files in data/gemini/runs/, or register a run you wrote yourself. A run is Gemini's answer exactly as pasted by the maintainer; items are verified by research/gemini/ingest.py, never by hand.
