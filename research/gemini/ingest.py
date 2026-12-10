#!/usr/bin/env python3
"""Gemini research runs: register what was pasted, then verify every item by retrieving its source. Gemini's output is untrusted.

  ingest.py register FILE [--root REPO]
      Checks the JSON shape, stores it unchanged as data/gemini/runs/<from>_<to>.json and moves data/gemini/state.json
      forward (lastCheckedDate, run log). Nothing is verified or published at this step.

  ingest.py verify --runs-dir DIR --cache-dir DIR [--base signals.json] --out signals.json
      For every run file: fetch each item's URL (robots.txt honoured; an archived copy is used when a site blocks scripts; PDFs are read
      with pdftotext), then keep the item only if the same checks as the article reader pass:
        quote occurs word for word in the page text; the quote itself names both countries; at least 70% of the summary's content words
        occur in the quote; the summary passes the language rules; no quote that refers to an earlier year.
      Results are cached per run file (by content hash), so nothing is fetched twice. Verified items are merged into the signals file.
"""
import argparse, datetime, hashlib, json, os, re, subprocess, sys, urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "reader"))
sys.path.insert(0, os.path.dirname(HERE))
import read_news as R  # Fetcher, extract_article, verify, norm, CHALLENGE, now_utc


def load_cfg():
    return json.load(open(os.path.join(HERE, "..", "reader", "reader.json"), encoding="utf-8"))


def check_shape(run, codes):
    problems = []
    if not isinstance(run, dict) or "period" not in run or "items" not in run:
        return ["top level must be an object with 'period' and 'items'"]
    p = run["period"]
    try:
        datetime.date.fromisoformat(p["from"]); datetime.date.fromisoformat(p["to"])
    except Exception:
        problems.append("period.from and period.to must be YYYY-MM-DD dates")
    if not isinstance(run["items"], list):
        return problems + ["'items' must be a list"]
    for i, it in enumerate(run["items"]):
        if not isinstance(it, dict):
            problems.append(f"item {i}: not an object"); continue
        missing = [f for f in ("actor", "target", "summary", "quote", "url") if not it.get(f)]
        if missing:
            problems.append(f"item {i}: missing {', '.join(missing)}")
        elif it["actor"] not in codes or it["target"] not in codes:
            problems.append(f"item {i}: country code not in the configured list")
    return problems


def register(path, root):
    cfg = load_cfg()
    raw = open(path, encoding="utf-8-sig").read().strip()
    raw = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw)  # tolerate a pasted code fence
    run = json.loads(raw)
    problems = check_shape(run, set(cfg["countries"]))
    if problems:
        print("NOT REGISTERED:")
        for x in problems[:20]:
            print("  -", x)
        sys.exit(1)
    frm, to = run["period"]["from"], run["period"]["to"]
    dest = os.path.join(root, "data/gemini/runs", f"{frm}_{to}.json")
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    json.dump(run, open(dest, "w", encoding="utf-8", newline="\n"), indent=1, ensure_ascii=False)
    sp = os.path.join(root, "data/gemini/state.json")
    st = json.load(open(sp, encoding="utf-8"))
    st["runs"] = [r for r in st["runs"] if r["from"] != frm or r["to"] != to] + [{"from": frm, "to": to, "items": len(run["items"]), "registeredAt": R.now_utc()}]
    st["runs"].sort(key=lambda r: r["from"])
    if st["lastCheckedDate"] is None or to > st["lastCheckedDate"]:
        st["lastCheckedDate"] = to
    json.dump(st, open(sp, "w", encoding="utf-8", newline="\n"), indent=2)
    print(f"registered {os.path.relpath(dest, root)}: {len(run['items'])} items; lastCheckedDate = {st['lastCheckedDate']}")


def pdf_text(data):
    p = subprocess.run(["pdftotext", "-", "-"], input=data, capture_output=True)
    return p.stdout.decode("utf-8", "replace")


def get_page(fetcher, url, max_chars=400000):
    """Returns (text, title, published, final_url, method). Tries a direct polite fetch, then an archived copy. Raises ValueError with a reason."""
    reason = "unknown"
    try:
        u = urllib.parse.urlparse(url)
        if u.scheme not in ("http", "https") or not u.hostname or not R.is_public_host(u.hostname):
            raise ValueError("not a public http(s) host")
        if not fetcher.allowed(url):
            raise ValueError("robots.txt or host policy disallows")
        data, ctype, final = fetcher._get(url, "text/html,application/pdf,*/*;q=0.5")
        if data[:5] == b"%PDF-" or "pdf" in ctype.lower():
            return pdf_text(data), None, None, final, "direct"
        markup = data.decode("utf-8", "replace")
        if R.CHALLENGE.search(markup[:6000]) and len(markup) < 40000:
            raise ValueError("challenge page")
        art = R.extract_article(markup, max_chars)
        if len(art["text"]) < 400:
            raise ValueError("too little article text")
        return art["text"], art["title"], art["publishedAt"], final, "direct"
    except ValueError as e:
        reason = str(e)
        if reason.startswith("not a public"):
            raise  # never look for an archived copy of a private or malformed address
    except Exception as e:
        reason = f"fetch failed: {type(e).__name__}"
    try:  # an archived copy of the same page: an open archive, so we only read what it already holds
        import landmarks as L
        data, ctype, ts = L.wayback_snapshot(url)
        if data[:5] == b"%PDF-":
            return pdf_text(data), None, None, url, f"wayback@{ts}"
        art = R.extract_article(data.decode("utf-8", "replace"), max_chars)
        if len(art["text"]) >= 400:
            return art["text"], art["title"], art["publishedAt"], url, f"wayback@{ts}"
        reason += "; archived copy has too little text"
    except Exception as e:
        reason += f"; no archived copy ({type(e).__name__})"
    raise ValueError(reason)


def verify_run(run, run_hash, fetcher, cfg, today):
    codes, types = set(cfg["countries"]), {"other"}
    out = {"runSha256": run_hash, "period": run["period"], "verifiedAtUtc": R.now_utc(), "results": []}
    pages = {}
    for it in run["items"]:
        res = {"url": it.get("url"), "actor": it.get("actor"), "target": it.get("target")}
        url = it.get("url", "")
        try:
            if url not in pages:
                pages[url] = get_page(fetcher, url)
            text, title, published, final, method = pages[url]
        except ValueError as e:
            res.update(status="rejected", reason=f"source not retrievable: {e}")
            out["results"].append(res)
            continue
        sig, why = R.verify({"actor": it["actor"], "target": it["target"], "type": "other", "date": it.get("date"), "summary": it["summary"], "quote": it["quote"]},
                            R.norm(text), codes, types, today, cfg["aliases"])
        if sig is None:
            res.update(status="rejected", reason=why)
            out["results"].append(res)
            continue
        earliest = datetime.date.fromisoformat(run["period"]["from"]) - datetime.timedelta(days=7)
        if sig["date"] and datetime.date.fromisoformat(sig["date"]) < earliest:
            sig["date"] = None  # outside the period asked for: keep the report but do not claim a date
        sig["id"] = hashlib.sha1((final + "|" + sig["quote"]).encode()).hexdigest()[:16]
        sig.update({"articleDate": published, "retrievedAtUtc": R.now_utc(), "model": f"Gemini (maintainer query, {run['period']['from']} to {run['period']['to']})",
                    "promptVersion": "gemini-run-" + run_hash[:8], "retrievalMethod": method,
                    "article": {"url": final, "title": (title or it.get("title") or urllib.parse.urlparse(final).netloc)[:300], "domain": urllib.parse.urlparse(final).netloc.lower().removeprefix("www."),
                                "textSha256": hashlib.sha256(text.encode()).hexdigest()}})
        res.update(status="verified", signal=sig)
        out["results"].append(res)
    return out


def verify(args):
    cfg = load_cfg()
    lim = cfg["limits"]
    today = datetime.datetime.now(datetime.timezone.utc).date()
    os.makedirs(args.cache_dir, exist_ok=True)
    fetcher = R.Fetcher(cfg["userAgent"], lim["fetchTimeoutSeconds"], 8_000_000, lim["secondsBetweenRequestsPerHost"])
    verified, stats = [], {"runs": 0, "items": 0, "verified": 0, "rejected": {}}
    for fn in sorted(os.listdir(args.runs_dir)) if os.path.isdir(args.runs_dir) else []:
        if not fn.endswith(".json"):
            continue
        raw = open(os.path.join(args.runs_dir, fn), "rb").read()
        h = hashlib.sha256(raw).hexdigest()
        cache = os.path.join(args.cache_dir, fn.replace(".json", ".verified.json"))
        res = json.load(open(cache, encoding="utf-8")) if os.path.exists(cache) else None
        if not res or res.get("runSha256") != h:
            run = json.loads(raw)
            if check_shape(run, set(cfg["countries"])):
                print(f"skip {fn}: shape problems")
                continue
            print(f"verifying {fn}: {len(run['items'])} items")
            res = verify_run(run, h, fetcher, cfg, today)
            json.dump(res, open(cache, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
        stats["runs"] += 1
        for r in res["results"]:
            stats["items"] += 1
            if r["status"] == "verified":
                stats["verified"] += 1
                verified.append(r["signal"])
            else:
                k = r["reason"].split(":")[0]
                stats["rejected"][k] = stats["rejected"].get(k, 0) + 1
    base = json.load(open(args.base, encoding="utf-8")) if args.base and os.path.exists(args.base) else {"meta": {}, "signals": []}
    keep_from = (today - datetime.timedelta(days=lim["keepDays"])).isoformat()
    when = lambda s: s.get("date") or s.get("articleDate") or s["retrievedAtUtc"][:10]
    merged = {s["id"]: s for s in base.get("signals", []) if when(s) >= keep_from}
    merged.update({s["id"]: s for s in verified if when(s) >= keep_from})
    signals = sorted(merged.values(), key=when, reverse=True)[: lim["maxSignalsKept"]]
    bm = base.get("meta") or {}
    meta = {"generatedAtUtc": R.now_utc(), "model": "Local Qwen3-VL-8B-Instruct and/or Gemini queried by a maintainer; every item verified by code",
            "promptVersion": bm.get("promptVersion", "n/a"),
            "method": ("A language model (a local one overnight, or Gemini queried by a maintainer for a date range) proposes documented actions with a source link and a quoted sentence. "
                       "Code then retrieves the page (robots.txt honoured; an archived copy when a site blocks scripts) and keeps an item only if the quote occurs word for word, names both countries, "
                       "and supports the summary. Article text is not stored."),
            "lastRun": {"local": bm.get("lastRun"), "gemini": stats}}
    json.dump({"meta": meta, "signals": signals}, open(args.out, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    print(json.dumps(stats))


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("register")
    r.add_argument("file")
    r.add_argument("--root", default=ROOT)
    v = sub.add_parser("verify")
    v.add_argument("--runs-dir", required=True)
    v.add_argument("--cache-dir", required=True)
    v.add_argument("--base", default=None)
    v.add_argument("--out", required=True)
    a = ap.parse_args()
    if a.cmd == "register":
        register(a.file, a.root)
    else:
        verify(a)


if __name__ == "__main__":
    main()
