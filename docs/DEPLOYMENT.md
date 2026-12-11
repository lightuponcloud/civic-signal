# Deployment (GitHub Pages)

Nothing has been created or pushed remotely. These are the steps the maintainer must perform.

## One-time repository setup

1. Create the repository (suggested name `civic-signal`) and push this directory as its root.
2. **Settings > Pages > Build and deployment > Source: GitHub Actions.**
3. **Settings > Branches**: protect `main`; require pull requests, at least one approving review (use CODEOWNERS), and the `CI` status check; disallow force pushes.
4. **Settings > Actions > General**: set default `GITHUB_TOKEN` permissions to read-only; do not allow workflows to approve pull requests; require approval for workflows from outside collaborators; restrict allowed actions to GitHub-owned ones.
5. **Settings > Environments**: create `data-collection` with required reviewers. Put provider/model secrets (names below) in that environment only, never in repository-level secrets.
6. Optional: enable Dependabot alerts and updates (config included for GitHub Actions).

## Secrets (names only; none are needed today)

| Secret | Used for | When |
|---|---|---|
| `CONGRESS_API_KEY` | Congress.gov adapter | After that provider is verified and an adapter is written |
| `UCDP_API_TOKEN` | UCDP API (optional; manual snapshot import needs none) | Same |
| `MODEL_PROVIDER_API_KEY` | Configured model provider | If a provider is configured |

Secrets are exposed only to the `collect` workflow on `schedule`/`workflow_dispatch` in the `data-collection` environment, never to pull-request workflows. The browser has no credentials, no write access and (by CSP) no external connections.

## Base path

No configuration is required. The site uses relative URLs, so `https://<user>.github.io/<repo>/` works. This was verified by serving a copy under `/my-user/civic-signal/`; it has not been deployed to GitHub.

## Workflows

- `ci.yml`: on pull requests and pushes, runs the browser test suites in headless Chrome (read-only token; no secrets).
- `pages.yml`: on pushes to `main`, runs the same tests, then uploads `site/` and deploys.
- `collect.yml`: weekly and manual. Currently a documented no-op because no provider is enabled and no adapter has a verified endpoint. Pin third-party actions to commit SHAs before relying on the workflows (tags are used here because SHAs could not be looked up offline).

None of the workflows have been run on GitHub. They are written to match the locally verified commands (`tools/run-tests.sh`, which itself is unverified on Linux; the PowerShell equivalent was verified).

## Review and approval flow

1. A collector or model writes proposals to `data/raw/` or opens a PR with records `reviewStatus: pending_review`.
2. A human reviewer who is not the author opens `tools/publish.html`, checks the withheld list, and adds a `ReviewDecision` bound to the record hash (the publisher shows hashes in its report).
3. CODEOWNERS require review of `data/reviewed/` and `config/`.
4. The maintainer builds the snapshot, commits `tests/fixtures/published/`, and merges. Prior snapshots stay in git history and `snapshots-index.json`.

## Corrections

Corrections are appended as `Correction` records (status `published`, with a field patch) and applied at publish time; the previous version is kept in `history.json`. A correction channel is provided through the issue template in `.github/ISSUE_TEMPLATE/correction.yml`.

## Nightly live data (one-time setup)

The behaviour layer updates itself. After the one-time steps below nothing needs to be done by hand.

1. On the server that runs the job (needs python3 + numpy, poppler-utils, curl, git):
   `ssh-keygen -t ed25519 -f ~/.ssh/civic_signal_deploy -N ""`
2. In the GitHub repository: **Settings > Deploy keys > Add deploy key**, paste `~/.ssh/civic_signal_deploy.pub` and tick **Allow write access**. Keep `main` protected (see above) so the key can only publish to `live-data`.
3. First run (also does the initial download, which takes hours and about 45 GB): `research/download-gdelt-events.sh /data/gdelt` then `research/nightly.sh`.
4. Schedule it: `17 5 * * * /path/to/civic-signal/research/nightly.sh >> ~/civic-signal-nightly.log 2>&1`.

`nightly.sh` refuses to publish if `research/validate_live.py` fails (stale, inconsistent or malformed data). The `live-data` branch triggers `pages.yml`, which overlays the files, runs the full test suite and deploys; if a test fails the previous deployment stays up. Settings > Pages must be set to **GitHub Actions**.

## Search engines and the site address

`research/seo.py` rebuilds one static page per country, `sitemap.xml` and `robots.txt` from `site/data/live/kpis.json`; the Pages workflow runs it before the tests and the deploy. It takes the site address from the canonical link in `site/index.html` (currently `https://lightuponcloud.github.io/civic-signal/`). If the site moves to another address or a custom domain, set a repository variable `SITE_URL` (Settings > Secrets and variables > Actions > Variables) and every canonical link, social card and sitemap entry follows. After the first deploy, submit `sitemap.xml` in Google Search Console and Bing Webmaster Tools.