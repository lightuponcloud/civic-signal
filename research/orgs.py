#!/usr/bin/env python3
"""Graph 2: how organisations relate to cooperation between their members. Associations, not proven effects.

Research tooling (server side, Python 3 + numpy). Output is a static JSON file for the website.

Input : DEST/agg_all.npz (aggregate.py --combine), organizations.json (Wikidata ids), Wikidata SPARQL (membership and start/end dates, CC0)
Output: OUT/orgs.json

Two analyses, both within-country so that a country's general friendliness cannot explain the result:
  1. Insider premium (trailing 52 weeks, every quarter): for each member c, tone toward fellow members minus tone toward non-members
     (mean Goldstein score of c's events). The organisation's value is the mean over its members; the 95% interval comes from
     resampling member countries. It says whether insiders treat each other better than they treat outsiders, and whether that gap
     is growing. It does not show that membership caused it: countries choose their partners.
  2. Accession event study (difference-in-differences within the joining country): for a country j that joined at date T, compare the
     change in tone between j and its new fellow members (52 weeks before vs after, with a 4-week gap) with the change between j and
     countries that are not members. Interval from resampling partner countries. Needs >= MIN_POST weeks after T.
"""
import argparse, datetime, json, os, time, urllib.parse, urllib.request
import numpy as np
import kpi as K

UA = "CivicSignalResearch/0.1 (+https://github.com/lightuponcloud/civic-signal; public-interest research)"
MIN_MEMBERS = 4
MIN_EVENTS = 100
MIN_PARTNER_EVENTS = 40
PRE_WEEKS, POST_WEEKS, GAP, MIN_POST = 52, 52, 4, 26
BOOT = 800


def sparql(query):
    url = "https://query.wikidata.org/sparql?format=json&query=" + urllib.parse.quote(query)
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/sparql-results+json"})
    with urllib.request.urlopen(req, timeout=180) as r:
        data = json.loads(r.read())["results"]["bindings"]
    time.sleep(2)
    return data


def memberships(qid):
    q = f"""SELECT ?iso ?start ?end WHERE {{
      {{ ?c p:P463 ?st . ?st ps:P463 wd:{qid} . OPTIONAL {{?st pq:P580 ?start}} OPTIONAL {{?st pq:P582 ?end}} }}
      UNION
      {{ wd:{qid} p:P527 ?st2 . ?st2 ps:P527 ?c . OPTIONAL {{?st2 pq:P580 ?start}} OPTIONAL {{?st2 pq:P582 ?end}} }}
      ?c wdt:P298 ?iso . }}"""
    out = {}
    for r in sparql(q):
        iso = r["iso"]["value"]
        s = r.get("start", {}).get("value", "")[:10] or None
        e = r.get("end", {}).get("value", "")[:10] or None
        out.setdefault(iso, set()).add((s, e))
    return {k: sorted(v, key=lambda t: (t[0] or "0000", t[1] or "9999")) for k, v in out.items()}


def is_member(intervals, date):
    for s, e in intervals:
        if (s is None or s <= date) and (e is None or date <= e):
            return True
    return False


def first_start(intervals):
    starts = [s for s, _ in intervals if s]
    return min(starts) if starts else None


def boot_ci(x, rng):
    x = np.asarray([v for v in x if np.isfinite(v)])
    if len(x) < 3:
        return None, None, None
    means = rng.choice(x, size=(BOOT, len(x)), replace=True).mean(axis=1)
    return float(x.mean()), float(np.quantile(means, 0.025)), float(np.quantile(means, 0.975))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("dest")
    ap.add_argument("--orgs", required=True)
    ap.add_argument("--out", default=None)
    args = ap.parse_args()
    out_dir = args.out or os.path.join(args.dest, "results")
    os.makedirs(out_dir, exist_ok=True)
    rng = np.random.default_rng(11)
    z = np.load(os.path.join(args.dest, "agg_all.npz"))
    day, a, b, v = z["day"], z["a"], z["b"], z["v"]
    d0, d1 = int(day.min()), int(day.max())
    W = (d1 - d0) // 7 + 1
    allc = np.unique(np.concatenate([a, b]))
    vol = np.zeros(len(allc)); np.add.at(vol, np.searchsorted(allc, a), v[:, 7]); np.add.at(vol, np.searchsorted(allc, b), v[:, 7])
    top = np.sort(allc[np.argsort(-vol)[:K.M_TOP]])
    code_idx = {str(c): i for i, c in enumerate(top)}
    n, gs, q = K.build_arrays(day, a, b, v, top, d0, W)
    days_present = np.zeros(W); np.add.at(days_present, ((np.unique(day) - d0) // 7).astype(int), 1)
    week_ok = days_present >= K.MIN_DAYS_PER_WEEK
    n[:, :, ~week_ok] = 0; gs[:, :, ~week_ok] = 0
    last_full = int(np.max(np.nonzero(days_present >= 7)[0]))
    ends = list(range(last_full, K.WINDOW - 1, -K.STEP))[::-1]
    date_of = lambda w: str(K.EPOCH + int(d0 + 7 * w + 6))
    M = len(top)
    orgs_cfg = json.load(open(args.orgs, encoding="utf-8"))["organizations"]
    result = {"meta": {"generatedAtUtc": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "membershipSource": "Wikidata (CC0), queried at run time",
                       "eventSource": "GDELT 1.0 daily event files", "windowEnds": [date_of(e) for e in ends], "version": "orgs-2026-12-10.1",
                       "design": ["Insider premium: tone toward fellow members minus tone toward non-members, per member, averaged (within-country contrast).",
                                  "Accession study: change in tone between a joining country and its new fellow members, relative to its change with non-members (difference-in-differences within the joining country).",
                                  "Both are associations. Countries choose partners and organisations; neither analysis shows that membership caused the difference."]},
              "organizations": []}
    for cfg in orgs_cfg:
        try:
            mem = memberships(cfg["qid"])
        except Exception as e:
            print(cfg["id"], "wikidata failed:", e)
            continue
        in_data = {c: iv for c, iv in mem.items() if c in code_idx}
        with_start = sum(1 for iv in in_data.values() if first_start(iv))
        entry = {"id": cfg["id"], "name": cfg["name"], "qid": cfg["qid"], "membersListed": len(mem), "membersInData": len(in_data), "membersWithStartDate": with_start,
                 "caveats": [], "premium": None, "accessions": []}
        if with_start < len(in_data):
            entry["caveats"].append(f"{len(in_data) - with_start} of {len(in_data)} members have no start date in Wikidata and are treated as members for the whole period.")
        # 1. insider premium per window
        series, lo, hi, nmem = [], [], [], []
        for e in ends:
            t0, t1 = e - K.WINDOW + 1, e
            wend = date_of(e)
            idx = [code_idx[c] for c, iv in in_data.items() if is_member(iv, wend)]
            if len(idx) < MIN_MEMBERS:
                series.append(None); lo.append(None); hi.append(None); nmem.append(len(idx)); continue
            mask = np.zeros(M, bool); mask[idx] = True
            prem = []
            for c in idx:
                m_in = mask.copy(); m_in[c] = False
                m_out = ~mask
                n_in = n[c][m_in][:, t0:t1 + 1].sum(); n_out = n[c][m_out][:, t0:t1 + 1].sum()
                if n_in < MIN_EVENTS or n_out < MIN_EVENTS:
                    continue
                prem.append(gs[c][m_in][:, t0:t1 + 1].sum() / n_in - gs[c][m_out][:, t0:t1 + 1].sum() / n_out)
            mean, l, h_ = boot_ci(prem, rng)
            series.append(mean); lo.append(l); hi.append(h_); nmem.append(len(prem))
        if any(s is not None for s in series):
            r = lambda x: None if x is None else round(float(x), 3)
            entry["premium"] = {"series": [r(x) for x in series], "lo95": [r(x) for x in lo], "hi95": [r(x) for x in hi], "membersUsed": nmem}
        # 2. accession event study
        for c, iv in sorted(in_data.items()):
            T = first_start(iv)
            if not T or T < str(K.EPOCH + d0 + 7 * (PRE_WEEKS + GAP)):
                continue
            wT = (int((np.datetime64(T) - K.EPOCH).astype("timedelta64[D]").astype(int)) - d0) // 7
            post_end = min(wT + GAP + POST_WEEKS, last_full)
            if post_end - (wT + GAP) < MIN_POST:
                continue
            j = code_idx[c]
            pre = slice(wT - GAP - PRE_WEEKS, wT - GAP)
            post = slice(wT + GAP, post_end + 1)
            before_members = [code_idx[x] for x, ivx in in_data.items() if x != c and is_member(ivx, T)]
            mask = np.zeros(M, bool); mask[before_members] = True; mask[j] = False
            outsiders = [x for x in range(M) if x != j and not mask[x] and top[x] not in in_data]

            def partner_change(x):
                npre = n[j, x, pre].sum() + n[x, j, pre].sum(); npost = n[j, x, post].sum() + n[x, j, post].sum()
                if npre < MIN_PARTNER_EVENTS or npost < MIN_PARTNER_EVENTS:
                    return np.nan
                tpre = (gs[j, x, pre].sum() + gs[x, j, pre].sum()) / npre
                tpost = (gs[j, x, post].sum() + gs[x, j, post].sum()) / npost
                return tpost - tpre
            ins = np.array([partner_change(x) for x in before_members]); out = np.array([partner_change(x) for x in outsiders])
            ins, out = ins[np.isfinite(ins)], out[np.isfinite(out)]
            if len(ins) < 3 or len(out) < 10:
                continue
            did = float(ins.mean() - out.mean())
            bs = rng.choice(ins, size=(BOOT, len(ins))).mean(axis=1) - rng.choice(out, size=(BOOT, len(out))).mean(axis=1)
            entry["accessions"].append({"code": c, "name": K.NAMES.get(c, c), "joined": T, "didTone": round(did, 3), "lo95": round(float(np.quantile(bs, 0.025)), 3), "hi95": round(float(np.quantile(bs, 0.975)), 3),
                                        "insiderPartners": int(len(ins)), "outsiderPartners": int(len(out)), "weeksBefore": PRE_WEEKS, "weeksAfter": int(post_end - (wT + GAP) + 1)})
        print(f"{cfg['id']:12s} listed {len(mem):3d} in data {len(in_data):3d} start dates {with_start:3d} | premium latest {entry['premium']['series'][-1] if entry['premium'] else None} | accessions {[(x['code'], x['didTone']) for x in entry['accessions']]}")
        result["organizations"].append(entry)
    with open(os.path.join(out_dir, "orgs.json"), "w", encoding="utf-8") as f:
        json.dump(result, f, separators=(",", ":"))
    print("wrote", os.path.join(out_dir, "orgs.json"))


if __name__ == "__main__":
    main()
