#!/usr/bin/env python3
"""Landmark source retrieval and quote verification (fully automated, no manual downloads).

Research tooling (Python 3 stdlib + the `pdftotext` binary). Not part of the deployed site.

Usage:
  landmarks.py --manifest data/landmarks/sources.manifest.json --events data/landmarks/iran-cluster.events.json \
               --sources-dir <scratch dir, not committed> --meta-dir data/landmarks/sources --out data/landmarks/iran-cluster.verified.json

Retrieval strategies (manifest field "via"), all of them open interfaces that do not require getting past a bot check:
  direct            plain HTTPS GET of "url"
  un_ods            the UN Official Document System symbol API: documents.un.org/api/symbol/access?s=<symbol>&l=en&t=pdf
  wayback           the Internet Archive copy of "url" (availability API, then the id_ raw snapshot). Used when a publisher
                    blocks scripts. The snapshot timestamp is recorded, so the quote is checked against a dated archived copy.
  direct_or_wayback try direct; if the response is an error or a challenge page, fall back to wayback
  lda_abstract      UK Parliament Linked Data API record (Open Parliament Licence): the briefing abstract
  wikipedia         MediaWiki API plain-text extract of an article, pinned to its revision id (secondary source)
Every document gets a sidecar <docId>.meta.json (url, retrieval time and method, snapshot timestamp, sha256, tier).
An existing sidecar whose sha256 still matches is kept (the original retrieval time is preserved).

Verification: an excerpt is accepted only if it occurs in the document text after normalising whitespace, quotation marks,
dashes, the ellipsis character and spaces before punctuation. Event status is computed, never set by hand:
  verified_quote   every excerpt found          excerpt_mismatch   at least one excerpt not found          lead   no excerpts
"""
import argparse, datetime, gzip, hashlib, html, json, os, re, subprocess, sys, time, urllib.parse, urllib.request

UA = "CivicSignalResearch/0.1 (+https://github.com/lightuponcloud/civic-signal; public-interest research)"
MAX_QUOTE = 300
PAUSE = 1.2  # seconds between requests
CHALLENGE = re.compile(r"Just a moment|Checking your browser|Browser check|Enable JavaScript and cookies|Access Denied", re.I)


def norm(t):
    t = t.replace("\u2019", "'").replace("\u2018", "'").replace("\u201c", '"').replace("\u201d", '"')
    t = re.sub("[\u2010\u2011\u2012\u2013\u2014\u2212]", "-", t).replace("\u2026", "...").replace("\u00a0", " ")
    t = re.sub(r"\s+", " ", t).strip()
    return re.sub(r"\s+([.,;:!?)])", r"\1", t)


def squash(t):
    return re.sub(r"\s+", "", norm(t))


def sha256_bytes(b):
    return hashlib.sha256(b).hexdigest()


def now_utc():
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def http_get(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Encoding": "gzip"})
    with urllib.request.urlopen(req, timeout=120) as r:
        data = r.read()
        ctype = r.headers.get("Content-Type", "")
    if data[:2] == b"\x1f\x8b":
        data = gzip.decompress(data)
    time.sleep(PAUSE)
    return data, ctype


def looks_blocked(data, ctype):
    if len(data) < 1000:
        return "response too small"
    if data[:5] != b"%PDF-":
        head = data[:6000].decode("utf-8", "replace")
        if CHALLENGE.search(head) and len(data) < 30000:
            return "challenge page"
    return None


def wayback_snapshot(url):
    info, _ = http_get("https://archive.org/wayback/available?url=" + urllib.parse.quote(url, safe=""))
    snap = (json.loads(info).get("archived_snapshots") or {}).get("closest")
    if not snap or not snap.get("available"):
        raise RuntimeError("no archived copy available")
    ts = snap["timestamp"]
    data, ctype = http_get(f"http://web.archive.org/web/{ts}id_/{url}")
    return data, ctype, ts


def fetch(s):
    """Return (bytes, extension, info dict) for one manifest source."""
    via = s["via"]
    if via == "un_ods":
        data, _ = http_get("https://documents.un.org/api/symbol/access?s=" + urllib.parse.quote(s["symbol"], safe="/()") + "&l=en&t=pdf")
        if data[:5] != b"%PDF-":
            raise RuntimeError("UN ODS did not return a PDF")
        return data, "pdf", {"via": via}
    if via in ("direct", "direct_or_wayback"):
        try:
            data, ctype = http_get(s["url"])
            why = looks_blocked(data, ctype)
            if why:
                raise RuntimeError(why)
            return data, ("pdf" if data[:5] == b"%PDF-" else "html"), {"via": "direct"}
        except Exception as e:
            if via == "direct":
                raise
            direct_err = str(e)
        data, ctype, ts = wayback_snapshot(s["url"])
        return data, ("pdf" if data[:5] == b"%PDF-" else "html"), {"via": "wayback", "archiveSnapshot": ts, "directFailure": direct_err}
    if via == "wayback":
        data, ctype, ts = wayback_snapshot(s["url"])
        return data, ("pdf" if data[:5] == b"%PDF-" else "html"), {"via": "wayback", "archiveSnapshot": ts}
    if via == "lda_abstract":
        data, _ = http_get("https://lda.data.parliament.uk/researchbriefings.json?identifier=" + urllib.parse.quote(s["identifier"]))
        item = json.loads(data)["result"]["items"][0]
        abstract = item["abstract"]["_value"] if isinstance(item.get("abstract"), dict) else str(item.get("abstract"))
        text = f"{item.get('title')}\n{abstract}"
        return text.encode("utf-8"), "txt", {"via": via, "recordDate": (item.get("date") or {}).get("_value")}
    if via == "wikipedia":
        api = ("https://en.wikipedia.org/w/api.php?action=query&prop=extracts%7Crevisions&explaintext=1&exsectionformat=plain&rvprop=ids%7Ctimestamp"
               "&format=json&exlimit=1&titles=" + urllib.parse.quote(s["title"]))
        data, _ = http_get(api)
        page = list(json.loads(data)["query"]["pages"].values())[0]
        rev = page["revisions"][0]
        return page["extract"].encode("utf-8"), "txt", {"via": via, "revisionId": rev["revid"], "revisionTimestamp": rev["timestamp"],
                                                         "permalink": f"https://en.wikipedia.org/w/index.php?title={urllib.parse.quote(s['title'])}&oldid={rev['revid']}"}
    raise RuntimeError(f"unknown retrieval strategy {via}")


def to_text(path):
    if path.endswith(".pdf"):
        return subprocess.run(["pdftotext", path, "-"], capture_output=True, check=True).stdout.decode("utf-8", "replace")
    raw = open(path, encoding="utf-8", errors="replace").read()
    if path.endswith(".txt"):
        return raw
    raw = re.sub(r"<script.*?</script>|<style.*?</style>", "", raw, flags=re.S)
    return html.unescape(re.sub(r"<[^>]+>", " ", raw))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--events", required=True)
    ap.add_argument("--sources-dir", required=True)
    ap.add_argument("--meta-dir", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    os.makedirs(a.sources_dir, exist_ok=True)
    os.makedirs(a.meta_dir, exist_ok=True)
    docs, problems = {}, []
    for s in json.load(open(a.manifest, encoding="utf-8"))["sources"]:
        meta_path = os.path.join(a.meta_dir, s["docId"] + ".meta.json")
        prev = json.load(open(meta_path, encoding="utf-8")) if os.path.exists(meta_path) else None
        local = None
        for ext in ("pdf", "html", "txt"):
            p = os.path.join(a.sources_dir, f"{s['docId']}.{ext}")
            if os.path.exists(p):
                local = p
        info = None
        if local is None:
            try:
                data, ext, info = fetch(s)
            except Exception as e:
                problems.append(f"{s['docId']}: retrieval failed ({e})")
                continue
            local = os.path.join(a.sources_dir, f"{s['docId']}.{ext}")
            open(local, "wb").write(data)
        digest = sha256_bytes(open(local, "rb").read())
        text = to_text(local)
        published = s.get("publishedAt")
        if not published:  # IAEA documents carry "Date: 27 February 2026" in their header
            m = re.search(r"Date:\s*(\d{1,2}) (January|February|March|April|May|June|July|August|September|October|November|December) (\d{4})", text[:3000])
            if m:
                published = datetime.datetime.strptime(" ".join(m.groups()), "%d %B %Y").strftime("%Y-%m-%d")
        if prev and prev.get("sha256") == digest:
            meta = prev
        else:
            meta = {"docId": s["docId"], "tier": s.get("tier", "primary"), "sourceUrl": s.get("url") or s.get("symbol") or s.get("title") or s.get("identifier"),
                    "retrievedAtUtc": now_utc(), "retrievalMethod": (info or {}).get("via", "local_file"), **{k: v for k, v in (info or {}).items() if k != "via"},
                    "sha256": digest, "bytes": os.path.getsize(local), "publisher": s["publisher"], "title": s["title"], "publishedAt": published}
            json.dump(meta, open(meta_path, "w", encoding="utf-8"), indent=2, ensure_ascii=False)
        docs[s["docId"]] = {"meta": meta, "norm": norm(text), "squash": squash(text), "words": len(text.split())}
        print(f"{s['docId']}: {docs[s['docId']]['words']} words, {meta['retrievalMethod']}{' @' + meta['archiveSnapshot'] if meta.get('archiveSnapshot') else ''}, sha256 {digest[:12]}")

    spec = json.load(open(a.events, encoding="utf-8"))
    out_events, counts = [], {"verified_quote": 0, "excerpt_mismatch": 0, "lead": 0}
    for ev in spec["events"]:
        res = []
        for ex in ev.get("excerpts", []):
            q = ex["quote"]
            d = docs.get(ex["docId"])
            r = {"docId": ex["docId"], "quote": q}
            if len(q) > MAX_QUOTE:
                r["found"], r["why"] = False, f"quote longer than {MAX_QUOTE} characters"
            elif d is None:
                r["found"], r["why"] = False, "document not retrieved"
            elif norm(q) in d["norm"]:
                r["found"], r["match"] = True, "exact_after_normalisation"
            elif squash(q) in d["squash"]:
                r["found"], r["match"] = True, "whitespace_insensitive"
            else:
                r["found"], r["why"] = False, "quote not found in document text"
            if d is not None:
                m = d["meta"]
                r.update({"tier": m["tier"], "publisher": m["publisher"], "title": m["title"], "publishedAt": m["publishedAt"], "sourceUrl": m["sourceUrl"],
                          "retrievedAtUtc": m["retrievedAtUtc"], "retrievalMethod": m["retrievalMethod"], "sha256": m["sha256"]})
                for k in ("archiveSnapshot", "revisionId", "permalink"):
                    if m.get(k):
                        r[k] = m[k]
            res.append(r)
        status = "lead" if not res else ("verified_quote" if all(r["found"] for r in res) else "excerpt_mismatch")
        counts[status] += 1
        e2 = {k: v for k, v in ev.items() if k != "excerpts"}
        e2["status"] = status
        tiers = {r.get("tier") for r in res if r["found"]}
        e2["bestTier"] = None if not res or not all(r["found"] for r in res) else ("primary" if tiers == {"primary"} else ("secondary" if tiers == {"secondary"} else "mixed"))
        e2["excerpts"] = res
        out_events.append(e2)
        print(f"  {status:16s} {(e2['bestTier'] or '-'):9s} {ev['id']}" + ("" if status != "excerpt_mismatch" else "  <-- " + "; ".join(f"{r['docId']}: {r.get('why', '')}" for r in res if not r["found"])))
    json.dump({"caseStudy": spec["caseStudy"], "generatedAtUtc": now_utc(), "counts": counts, "sourceProblems": problems, "events": out_events},
              open(a.out, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    print(json.dumps(counts), "problems:", problems)
    sys.exit(1 if counts["excerpt_mismatch"] or problems else 0)


if __name__ == "__main__":
    main()
