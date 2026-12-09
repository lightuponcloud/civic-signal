# Instructions for AI agents working in this repository

This is a plain static HTML/JavaScript project (no Node.js, no Python, no build step). You update it by editing files and committing. Follow these rules exactly; they implement the project's evidence and safety policy.

## What you may do

- Add or edit records in `data/reviewed/*.js` (object literals using the helpers in `data/reviewed/_helpers.js`).
- Edit code in `site/js/`, `tools/pipeline/`, `tests/`, docs and CSS.
- Regenerate the snapshot with `tools\publish.ps1` and run `tools\run-tests.ps1`.

## What you must not do

- **Never invent real-world records**: no real people, quotes, votes, budgets, treaties, conflicts or sources. Anything you are not given or cannot cite from a retrieved document stays out. Fixtures stay clearly synthetic (`.invalid` URLs, fictional entities).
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
4. Commit `data/reviewed/`, `site/data/published/` and any code together, on a branch, with a message stating what changed and which sources support it. Open a pull request; do not push to `main`.

## Evidence rules for any new real-world record

- Every fact claim needs a `Source` (publisher, title, publication date, URL, retrieval timestamp) and a short excerpt (max 300 characters) it is entailed by. Headlines are discovery leads only.
- Commitment assessments report what the reviewed records show and what was searched; "not found" never means "did not happen".
- Strategic-pattern assessments need cited claims for every met/not-met criterion, alternatives, missing facts and counterevidence, and must abstain when evidence is thin. No numeric payoffs.
- Forecasts need a resolvable question, deadline, resolution rule, indicators linked to watch signals, and append-only revisions.
- Corrections are new `Correction` records; never edit history away.

See `docs/SOURCE_POLICY.md` and `docs/ARCHITECTURE.md`.
