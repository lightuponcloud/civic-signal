# Deployment (GitHub Pages)

The repository is `lightuponcloud/civic-signal`. The site is the `site/` directory, deployed by the Pages workflow.

## One-time repository setup

1. **Settings > Pages > Build and deployment > Source: GitHub Actions.**
2. **Settings > Branches**: protect `main` (pull requests, the `CI` status check, no force pushes). The nightly job's deploy key must only be able to publish to `live-data`.
3. **Settings > Actions > General**: set the default `GITHUB_TOKEN` permissions to read-only and restrict allowed actions to GitHub-owned ones.
4. Optional: enable Dependabot (a config for GitHub Actions is included).

The browser has no credentials, no write access and (by CSP) no external connections. There are no secrets in the repository.

## Base path

No configuration is required. The site uses relative URLs, so `https://<user>.github.io/<repo>/` and any sub-path work.

## Workflows

- `ci.yml`: on pull requests and pushes, runs the browser test suites in headless Chrome (read-only token; no secrets).
- `pages.yml`: on pushes to `main` and `live-data`, overlays the latest live data, rebuilds the country pages, runs the same tests, then uploads `site/` and deploys. A failing test leaves the previous deployment up.

Pin third-party actions to commit SHAs before relying on the workflows (tags are used here).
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