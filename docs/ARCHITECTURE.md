# Architecture

The site is plain static HTML, CSS and JavaScript (ES modules), served by GitHub Pages as-is. There is no build step. All data on the site is produced by the pipelines in `research/` and committed under `site/data/live/`; the browser only reads it.

```
research/ (server, Python)                          site/ (deployed)
  GDELT events -> aggregate.py -> kpi.py, orgs.py   ->  data/live/kpis.json, dyads.json, orgs.json
  open document interfaces -> landmarks.py          ->  data/live/landmarks.json
  Gemini runs / article reader -> verified signals  ->  data/live/signals.json
  seo.py                                            ->  c/<country>/index.html, sitemap.xml, robots.txt
                                                        js/ (router, pages, charts), css/
```

## Layers

- `site/js/main.js`: hash router and page shell. Pages are loaded on demand.
- `site/js/ui/`: pages (`home`, `world`, `organizations`, `whatif`, `ideas`, `sources`, `method`, and `gamelab-real`, the real-countries section of the Game Lab page), SVG charts (`viz.js`), the deeds scoreboard (`deeds.js`), the popup and DOM helpers. Text is set with `textContent` only, never `innerHTML`.
- `site/js/lib/`: pure, testable logic: KPI helpers (`kpis.js`), the what-if model (`whatif.js`) and the language lint (`language.js`).
- `site/js/schemas/`: a small in-repo schema library (`s.js`) and the validators for the live files (`live.js`). The browser re-validates every file it loads; anything that fails is not shown.
- `site/js/game/`: the Game Lab simulation (strategies, long round-robin, replicator dynamics) and its page. It imports only itself, the generic validator and the DOM helpers.

## Namespaces

Simulation (Game Lab) and real-world code are kept apart. The Game Lab cannot import real-world modules, real-world modules cannot import the Game Lab, and simulation output never appears in the published data. Only the router composes them: it loads both and mounts the real-countries section into the Game Lab page. `tests/isolation.test.js` enforces this on the import graph.

## Gates

- **Language lint** (`site/js/lib/language.js`, `research/`): intent/deception/corruption terms, inflammatory labels, sole causation, certainty overreach and partisan calls to action are rejected in every summary the pipelines write; negation-aware.
- **Landmark verification** (`research/landmarks.py`): an event is `verified_quote` only if every quoted excerpt occurs word for word in a document the code retrieved.
- **Publication gate** (`research/validate_live.py`): stale, inconsistent or malformed data is refused before it is pushed.
- **Browser validation** (`site/js/schemas/live.js`) and the **full test suite** in the deploy workflow stop anything that got past the first two.

## Tests

Two browser-run suites, no Node.js: `tests/run.html` (unit and data checks) and `tests/app.html` (every route in a real browser, interactions, axe-core accessibility). `tools/run-tests.ps1` (Windows) and `tools/run-tests.sh` (Linux/macOS, used by CI) run both in headless Chrome.
## Live layer

The behaviour layer is produced automatically and labeled machine-derived on every page. Nothing in it is typed by hand.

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
- **Machine-read reports** (research/reader/read_news.py): a local Qwen3-VL-8B-Instruct model (GPU, versions pinned to the operator's existing environment) reads yesterday's articles about the watched country pairs and lists documented actions. Code, not the model, decides what is kept: the quote must occur word for word in the fetched article, must itself name both countries, and the summary must be supported by it (at least 70% of its content words) and pass the language rules. Fetching honours robots.txt, refuses non-public hosts and never bypasses challenge pages or paywalls. Only the summary, a quote of at most 300 characters, the article URL and title, and hashes are stored.
- **Gemini runs** (research/gemini/): a maintainer asks Gemini for a date range with a saved prompt and stores the JSON answer unchanged (data/gemini/runs/, with state.json remembering the last checked date). The nightly job retrieves each item's page and applies the same checks as the article reader. Gemini's output is never trusted: wrong links and invented quotes are rejected because the page is fetched and the sentence must be found on it.
- **What-if model** (site/js/lib/whatif.js, input site/data/live/dyads.json): for each busy pair, how often each side was cooperative next week after each of the four joint states of the week before, over the last three years and over the whole record. The browser replays 52 weeks from the pair's current state (1,500 seeded simulations with Beta-sampled reactions for each of seven scenarios drawn side by side). It is a scenario model of media-coded behavior, not a forecast; the Game Lab simulation stays a separate module that never reads real data.
- **Three gates** stop bad data: `validate_live.py` on the server, schema validation in the browser, and the full test suite in the deploy workflow.