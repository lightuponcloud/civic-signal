#!/usr/bin/env python3
"""Gate for the live data files: refuses to publish anything that is stale, inconsistent or malformed.

Server-side check (Python 3 stdlib). The browser validates the same files again with site/js/schemas/live.js, and the deploy workflow runs
the full test suite on them, so a bad file is stopped in three places.

Usage: validate_live.py DIR [--max-age-days 10]
Exit code 0 = safe to publish.
"""
import argparse, datetime, json, math, os, sys

KPI_IDS = {"tone", "second_chances", "breaks_peace", "walk_the_talk", "reciprocity", "steadiness"}


def fail(msg):
    print("FAIL:", msg)
    sys.exit(1)


def finite(x):
    return x is None or (isinstance(x, (int, float)) and math.isfinite(x))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("dir")
    ap.add_argument("--max-age-days", type=int, default=10)
    a = ap.parse_args()
    k = json.load(open(os.path.join(a.dir, "kpis.json"), encoding="utf-8"))
    n = len(k["meta"]["windowEnds"])
    if n < 20:
        fail(f"only {n} windows")
    ends = k["meta"]["windowEnds"]
    if any(ends[i] >= ends[i + 1] for i in range(n - 1)):
        fail("window dates are not increasing")
    age = (datetime.date.today() - datetime.date.fromisoformat(k["meta"]["dataTo"])).days
    if age > a.max_age_days:
        fail(f"data ends {k['meta']['dataTo']}, {age} days old (limit {a.max_age_days})")
    if {x["id"] for x in k["kpis"]} != KPI_IDS or set(k["world"]) != KPI_IDS:
        fail("unexpected KPI set")
    if len(k["countries"]) < 30:
        fail(f"only {len(k['countries'])} countries")
    blocks = list(k["world"].values()) + [b for c in k["countries"] for b in c["kpis"].values()]
    for b in blocks:
        if len(b["series"]) != n:
            fail("series length differs from window count")
        if not all(finite(v) for v in b["series"]):
            fail("non-finite value in a series")
        for h, p in b["projection"].items():
            vals = [p["lo95"], p["lo80"], p["value"], p["hi80"], p["hi95"]]
            if not all(isinstance(v, (int, float)) and math.isfinite(v) for v in vals) or vals != sorted(vals):
                fail(f"projection bands out of order at horizon {h}")
    for key, b in k["world"].items():
        if sum(v is not None for v in b["series"]) < n * 0.9:
            fail(f"world series {key} has too many gaps")
    dy = json.load(open(os.path.join(a.dir, "dyads.json"), encoding="utf-8"))
    if len(dy["pairs"]) < 50:
        fail("too few country pairs in dyads.json")
    for pr in dy["pairs"]:
        for k in ("recent", "all"):
            c = pr[k]
            if c and any(x > y for sd in ("sideA", "sideB") for x, y in zip(c[sd]["c"], c[sd]["n"])):
                fail(f"{pr['a']}-{pr['b']}: more cooperations than observations")
    o = json.load(open(os.path.join(a.dir, "orgs.json"), encoding="utf-8"))
    if len(o["organizations"]) < 5:
        fail("too few organizations")
    for g in o["organizations"]:
        if g["premium"]:
            for i, v in enumerate(g["premium"]["series"]):
                if v is not None and not (g["premium"]["lo95"][i] <= v <= g["premium"]["hi95"][i]):
                    fail(f"{g['id']}: premium outside its own range")
    lm = json.load(open(os.path.join(a.dir, "landmarks.json"), encoding="utf-8"))
    if lm["counts"].get("excerpt_mismatch", 1) != 0 or lm["sourceProblems"]:
        fail("landmark verification reported mismatches or source problems")
    sig_path = os.path.join(a.dir, "signals.json")
    nsig = 0
    if os.path.exists(sig_path):
        sg = json.load(open(sig_path, encoding="utf-8"))
        ids = [s["id"] for s in sg["signals"]]
        if len(ids) != len(set(ids)):
            fail("duplicate report ids")
        for s in sg["signals"]:
            if len(s["quote"]) > 300 or not s["article"]["url"].startswith(("http://", "https://")):
                fail("report with an over-long quote or a bad URL")
        nsig = len(ids)
    print(f"OK: {n} windows to {ends[-1]}, data to {k['meta']['dataTo']} ({age} days old), {len(k['countries'])} countries, {len(o['organizations'])} organizations, {lm['counts'].get('verified_quote', 0)} verified events, {nsig} machine-read reports")


if __name__ == "__main__":
    main()
