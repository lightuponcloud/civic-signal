#!/usr/bin/env python3
"""Search-engine pages for the single-page site: one static, readable page per country, plus sitemap.xml, robots.txt and crawlable links in index.html.

The interactive app lives behind a URL fragment (#/world), which search engines do not index separately. These generated pages carry the same
numbers as plain HTML (no JavaScript needed), link into the interactive view, and are rebuilt from site/data/live/kpis.json, so they never drift
from the data. Python 3 standard library only. Run by the deploy workflow and committed so that local tests can see the output.

Usage: seo.py [--site DIR] [--site-url https://example.org/base/]
"""
import argparse, html, json, os, re, shutil

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DEFAULT_SITE = os.path.join(ROOT, "site")


def fmt(kid, v):
    if v is None:
        return "n/a"
    if kid == "tone":
        return f"{v:+.1f}"
    if kid in ("reciprocity", "steadiness"):
        return f"{v:.2f}"
    return f"{round(v * 100)}%"


PLAIN = {
    "tone": lambda c, v: f"On average, what {c} did and said toward other countries scored {fmt('tone', v)} on a scale from -10 (hostile) to +10 (friendly).",
    "second_chances": lambda c, v: f"In {fmt('second_chances', v)} of the weeks when {c} and a partner were both in conflict, {c} was cooperating again the following week.",
    "breaks_peace": lambda c, v: f"In {fmt('breaks_peace', v)} of the weeks when {c} and a partner were both cooperating, {c} turned hostile the following week.",
    "walk_the_talk": lambda c, v: f"Of the cooperative things {c} did, {fmt('walk_the_talk', v)} were deeds (aid, trade, deals, joint operations); the rest were words.",
    "reciprocity": lambda c, v: f"When a partner became one point friendlier, {c} became about {fmt('reciprocity', v)} points friendlier the following week, on top of carrying on as before.",
    "steadiness": lambda c, v: f"After a week that was one point friendlier than usual, {c}'s next week averaged {fmt('steadiness', v)} points friendlier than usual; higher means more predictable.",
}


def last_finite(arr):
    for i in range(len(arr) - 1, -1, -1):
        if arr[i] is not None:
            return i, arr[i]
    return None, None


def slugify(name, code, used):
    s = re.sub(r"[^a-z0-9]+", "-", name.lower().replace("&", "and")).strip("-") or code.lower()
    if s in used:
        s = f"{s}-{code.lower()}"
    used.add(s)
    return s


def esc(s):
    return html.escape(str(s), quote=True)


HEAD_NAV = ('<a class="brand" href="{root}#/" aria-label="Civic Signal home"><span class="brand-mark" aria-hidden="true"></span><span class="brand-name">CIVIC SIGNAL</span></a>'
            '<nav id="site-nav" aria-label="Main"><ul><li><a href="{root}#/">Overview</a></li><li><a href="{root}#/world">World behaviour</a></li>'
            '<li><a href="{root}#/organizations">Organizations</a></li><li><a href="{root}#/game-lab">Game Lab</a></li><li><a href="{root}#/what-if">What if?</a></li></ul></nav>')
FOOT = ('<footer class="site-foot"><div class="foot-grid"><div><h2>About</h2><p>Civic Signal scores how countries behave toward each other, from machine-coded news events. '
        'Scores describe what countries did, not why, and are not verdicts on intent or legitimacy.</p></div>'
        '<nav aria-label="Footer"><h2>Learn more</h2><ul><li><a href="{root}#/ideas">The ideas behind it</a></li><li><a href="{root}#/sources">Sources and coverage</a></li>'
        '<li><a href="{root}#/method">Method and limits</a></li></ul></nav>'
        '<div><h2>Author</h2><p class="foot-author"><strong>Vitalii Boiko</strong></p><ul><li><a href="https://www.linkedin.com/in/python-java-erlang-ai-ml-developer/" target="_blank" rel="noopener noreferrer">LinkedIn</a></li>'
        '<li><a href="https://x.com/VitaliiBoiko4" target="_blank" rel="noopener noreferrer">X (Twitter)</a></li></ul></div></div></footer>')


def country_page(c, kpis, meta, peers, site_url, slug):
    name, code = c["name"], c["code"]
    end = meta["windowEnds"][-1]
    rows, facts = [], []
    for k in kpis:
        kid = k["id"]
        i, v = last_finite(c["kpis"][kid]["series"])
        if v is None:
            continue
        prev = c["kpis"][kid]["series"][i - 4] if i - 4 >= 0 else None
        p4 = c["kpis"][kid]["projection"].get("4")
        rank = None
        vals = [x["kpis"][kid]["series"][i] for x in peers if x["kpis"][kid]["series"][i] is not None]
        if vals and k["direction"] != "neutral":
            better = sum(1 for x in vals if (x < v if k["direction"] == "higher_better" else x > v))
            rank = round(100 * better / len(vals))
        ahead = f"{fmt(kid, p4['value'])} (80% range {fmt(kid, p4['lo80'])} to {fmt(kid, p4['hi80'])})" if p4 and p4.get("value") is not None else "n/a"
        cmp_ = f"ahead of {rank}% of countries" if rank is not None else "style measure, not graded"
        rows.append(f'<tr><th scope="row">{esc(k["title"])}</th><td>{esc(fmt(kid, v))}</td><td>{esc(fmt(kid, prev))}</td><td>{esc(ahead)}</td><td>{esc(cmp_)}</td></tr>')
        facts.append(f"<li><strong>{esc(k['title'])}: {esc(fmt(kid, v))}.</strong> {esc(PLAIN[kid](name, v))}</li>")
    _, tone_v = last_finite(c["kpis"]["tone"]["series"])
    _, sc_v = last_finite(c["kpis"]["second_chances"]["series"])
    desc = (f"How {name} treats other countries: tone {fmt('tone', tone_v)}, second chances {fmt('second_chances', sc_v)}, "
            f"with a tested one-year projection. Scored the same way as every other country from news events, year to {end}.")
    title = f"{name}: how it treats other countries, scored from news events | Civic Signal"
    url = f"{site_url}c/{slug}/"
    ld = json.dumps({"@context": "https://schema.org", "@type": "WebPage", "name": f"{name}: how it treats other countries", "url": url, "description": desc,
                     "isPartOf": {"@type": "WebSite", "name": "Civic Signal", "url": site_url}, "dateModified": meta["dataTo"]}, ensure_ascii=False)
    root = "../../"
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}" />
<link rel="canonical" href="{esc(url)}" />
<meta name="robots" content="index,follow,max-image-preview:large" /><meta name="theme-color" content="#04070d" />
<meta property="og:type" content="website" /><meta property="og:site_name" content="Civic Signal" /><meta property="og:title" content="{esc(name)}: how it treats other countries" /><meta property="og:description" content="{esc(desc)}" /><meta property="og:url" content="{esc(url)}" /><meta property="og:image" content="{esc(site_url)}img/og.png" />
<meta name="twitter:card" content="summary_large_image" />
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'" />
<link rel="icon" href="{root}img/favicon.svg" type="image/svg+xml" /><link rel="stylesheet" href="{root}css/styles.css" />
<script type="application/ld+json">{ld}</script>
</head>
<body>
<a class="skip" href="#app">Skip to main content</a>
<header class="site-head">{HEAD_NAV.format(root=root)}</header>
<main id="app" tabindex="-1">
<header class="page-head"><h1 id="page-title">{esc(name)}: how it treats other countries</h1>
<p class="lead">Six plain measures of {esc(name)}'s behavior toward other countries over the 52 weeks to {esc(end)}, scored the same way as every other country, from machine-coded news events.</p></header>
<section class="panel" aria-labelledby="h-facts"><h2 id="h-facts">In plain words</h2><ul>{''.join(facts)}</ul>
<p><a class="btn" href="{root}#/world?country={esc(code)}">Explore {esc(name)} interactively</a></p></section>
<section class="panel" aria-labelledby="h-table"><h2 id="h-table">The numbers</h2>
<div class="table-wrap"><table><caption>{esc(name)}, trailing 52 weeks to {esc(end)}, with the value a year earlier and a one-year projection tested against the past</caption>
<thead><tr><th scope="col">Measure</th><th scope="col">Now</th><th scope="col">A year earlier</th><th scope="col">One year ahead</th><th scope="col">Compared with other countries</th></tr></thead><tbody>{''.join(rows)}</tbody></table></div>
<p class="muted small">These describe what {esc(name)} did, not why, and are not verdicts on intent or legitimacy. Based on machine-coded news events from {esc(meta['dataFrom'])} to {esc(meta['dataTo'])}. <a href="{root}#/method">How it is measured</a> &middot; <a href="{root}#/sources">Sources and coverage</a></p></section>
</main>
{FOOT.format(root=root)}
</body>
</html>
"""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--site", default=DEFAULT_SITE)
    ap.add_argument("--site-url", default=None)
    a = ap.parse_args()
    site = a.site
    idx_path = os.path.join(site, "index.html")
    idx = open(idx_path, encoding="utf-8").read()
    old = re.search(r'<link rel="canonical" href="([^"]+)"', idx).group(1)
    url = (a.site_url or old).rstrip("/") + "/"
    if url != old:
        idx = idx.replace(old, url)
    live = json.load(open(os.path.join(site, "data/live/kpis.json"), encoding="utf-8"))
    meta, kpis, countries = live["meta"], live["kpis"], live["countries"]
    out_dir = os.path.join(site, "c")
    shutil.rmtree(out_dir, ignore_errors=True)
    used, entries = set(), []
    for c in countries:
        slug = slugify(c["name"], c["code"], used)
        os.makedirs(os.path.join(out_dir, slug), exist_ok=True)
        open(os.path.join(out_dir, slug, "index.html"), "w", encoding="utf-8", newline="\n").write(country_page(c, kpis, meta, countries, url, slug))
        entries.append((c["name"], slug))
    entries.sort()
    links = "<p>Countries: " + " &middot; ".join(f'<a href="c/{s}/">{esc(n)}</a>' for n, s in entries) + "</p>"
    idx = re.sub(r"<!--SEO:COUNTRIES:BEGIN-->.*?<!--SEO:COUNTRIES:END-->", lambda m: f"<!--SEO:COUNTRIES:BEGIN-->{links}<!--SEO:COUNTRIES:END-->", idx, flags=re.S)
    open(idx_path, "w", encoding="utf-8", newline="\n").write(idx)
    urls = [url] + [f"{url}c/{s}/" for _, s in entries]
    open(os.path.join(site, "sitemap.xml"), "w", encoding="utf-8", newline="\n").write(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "".join(f"  <url><loc>{esc(u)}</loc><lastmod>{meta['dataTo']}</lastmod></url>\n" for u in urls) + "</urlset>\n")
    open(os.path.join(site, "robots.txt"), "w", encoding="utf-8", newline="\n").write(f"User-agent: *\nAllow: /\n\nSitemap: {url}sitemap.xml\n")
    print(f"wrote {len(entries)} country pages, sitemap.xml ({len(urls)} URLs), robots.txt; site url {url}")


if __name__ == "__main__":
    main()
