# Research: Prisoner's-dilemma metrics from GDELT event data

Server-side research tooling. **Not deployed, not part of the site, and not needed to run the site or its tests.**
(The site itself stays plain JavaScript; these scripts need Python 3 + numpy on a Linux server.)

## What it does

1. `download-gdelt-events.sh DEST [START] [END]` downloads the GDELT 1.0 daily Event files (one zip per day, 2013-04-01 onward). Resumable, descriptive User-Agent, size and zip checks. Days that could not be fetched are written to `DEST/missing.log`; re-running retries them.
2. `aggregate.py DEST --combine` reduces each day to directed country-pair aggregates (counts per CAMEO QuadClass, Goldstein sum, tone sum, mentions) and combines them into `DEST/agg_all.npz`. Raw files are untouched.
3. `analyze.py DEST --out DIR --watch watch-cameo.json` computes the metrics below, runs the pre-declared tests and the out-of-sample backtest, and writes `results.json` plus SVG charts.

## Mapping from events to the game (assumptions)

- A country's **move** toward another country in a week is the mean Goldstein score of the events it directs at that country (at least 3 events). Positive = cooperate (C), otherwise defect (D).
- A dyad-week state is (move of A, move of B): CC, CD, DC, DD.

## Metrics

| Metric | Definition | Axelrod property |
|---|---|---|
| reciprocity beta | coefficient of the other side's last-week score in a regression of this side's score on its own last-week score and the other's (dyad fixed effects, cluster-robust by dyad) | retaliation / niceness |
| clarity rho | coefficient on the side's own last-week score | clarity, inertia |
| forgiveness | P(next week is not DD given DD this week) | forgiveness |
| first-defection rate | P(next week is not CC given CC this week) | niceness |
| echo | share of dyad-weeks in DD | mutual-defection spiral |
| shadow proxy w | P(dyad has at least 10 events next week given at least 10 this week) | shadow of the future |

## Tests (declared before looking at results)

Properties are measured on the **first half** of the period and compared with the **second-half** outcome (mean joint Goldstein score) across country pairs, using Spearman rank correlation with dyad-bootstrap 95% intervals. A same-window version is also reported but is partly circular (states and outcome come from the same scores), so it is descriptive only. A backtest compares next-quarter forecasts with the persistence baseline.

## Limits

GDELT is machine-coded news; scores are noisy and reflect media attention as well as behaviour. Correlations are not causes. GDELT has no data for some days (see `missing.log`). Results describe the media record of state-to-state behaviour, not hidden intent.

## Run

```bash
./download-gdelt-events.sh /data/gdelt            # hours; ~30 GB
python3 aggregate.py /data/gdelt --combine
python3 analyze.py /data/gdelt --watch watch-cameo.json
```

## Live layer scripts (feed the website)

| Script | Purpose | Output |
|---|---|---|
| `kpi.py DEST --out DIR` | Six behaviour KPIs per country and for the world over trailing 52-week windows; rolling-origin backtest; projections with empirical error bands; GDELT gap handling; the country network; and each side's weekly reaction counts for every busy pair (memory-one model inputs) | `kpis.json`, `dyads.json` |
| `orgs.py DEST --orgs config/organizations.json --out DIR` | Insider premium per organization and accession event studies (Wikidata membership) | `orgs.json` |
| `landmarks.py --manifest ... --events ... --sources-dir ... --meta-dir ... --out ...` | Retrieves landmark source documents through open interfaces, records sidecars, verifies quotes word for word | `landmarks.json` (verified events) and `data/landmarks/sources/*.meta.json` |
| `validate_live.py DIR` | Publication gate: stale, inconsistent or malformed data is refused | exit code |
| `nightly.sh` | Cron entry point: download, aggregate, compute, verify, gate, push to the `live-data` branch | see docs/DEPLOYMENT.md |

KPI definitions (plain wording, formulas and the backtest at every horizon) are written into `kpis.json` itself and shown on the site next to each chart.
## Nightly article reader (local Qwen model)

`reader/read_news.py` reads yesterday's reports about the watched country pairs and turns them into short, verified, sourced signals (`signals.json`).

1. Candidate articles come from the `SOURCEURL` column of the GDELT daily file, for the dyads in `reader/reader.json`.
2. Fetching is polite: `robots.txt` is honoured, one request per host every few seconds, public hosts only (redirects to private addresses are refused), challenge pages and paywalls are skipped and never bypassed.
3. A local Qwen3-VL-8B-Instruct model (text only, bf16, one L4 GPU) lists documented actions with a neutral summary and one verbatim quote.
4. A signal is kept only if all of these hold: the quote occurs word for word in the fetched article; the quote itself names both countries; at least 70% of the summary's content words occur in the quote; the summary passes the language rules and contains no link or address; country codes and category are in the allowed lists. Everything else is counted in `meta.lastRun.rejected` and dropped.
5. Only the summary, the quote (at most 300 characters), the article URL and title, and hashes are stored. Article text is never stored.

The model reads and the code verifies. A summary can still be an imperfect paraphrase of a sentence that is itself an outlet's claim, which is why the site labels these items "machine-read" and shows the sentence next to the summary.

Environment (versions pinned to `/home/xentime/src/light/requirements.txt`; `flash_attn` is omitted because PyTorch's built-in attention is used):

```bash
cd /home/xentime/src/civic-signal
/home/xentime/.pyenv/versions/3.10.16-ffi8/bin/python -m venv .venv      # needs a Python with a working libffi
TMPDIR=$PWD/_tmp .venv/bin/pip install -r research/reader/requirements.txt  # the root filesystem is small: keep temp files on /home
.venv/bin/python research/reader/read_news.py --events-dir /mnt/pool3/life/gdelt/events --out /tmp/reader-out --day 20261208 --limit 10
```

`--no-model` runs discovery, fetching and extraction only (no GPU), which is useful for checking sources.
## Gemini research runs (replaces the need for a local model)

Instead of running a model overnight, a maintainer can ask Gemini for a date range and save the answer. Gemini is treated as an untrusted research assistant: its items are kept only if code can retrieve the cited page and find the quoted sentence on it.

1. **Make the prompt.** `python3 research/gemini/make_prompt.py` builds the prompt for the next period (the day after `data/gemini/state.json:lastCheckedDate` up to yesterday, 7 days at most) from `data/gemini/prompt-template.md` and the country pairs in `research/reader/reader.json`. It is also saved in `data/gemini/prompts/`.
2. **Ask Gemini** (with web search on) and copy its JSON answer unchanged into a file.
3. **Register it.** `python3 research/gemini/ingest.py register FILE` checks the shape, stores the answer as `data/gemini/runs/<from>_<to>.json` and moves `lastCheckedDate` forward. Commit and push the run and the state.
4. **Nothing else to do.** The nightly job (`nightly.sh`) retrieves every item's page (robots.txt honoured; an archived copy if the site blocks scripts; PDFs via `pdftotext`) and keeps an item only if the quote occurs word for word, names both countries, supports the summary and passes the language rules. Results are cached per run, so pages are fetched once. Verified items go into `signals.json` with `model: "Gemini (maintainer query, <from> to <to>)"`.

`python3 research/gemini/test_ingest.py` runs the offline checks. The local reader (`research/reader/`) still works and is switched on in `nightly.sh` with `USE_LOCAL_READER=1`.