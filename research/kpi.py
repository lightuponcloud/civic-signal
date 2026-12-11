#!/usr/bin/env python3
"""Country-level behaviour KPIs, backtested projections and honest uncertainty, from GDELT daily event aggregates.

Research tooling (server side, Python 3 + numpy). Output is a static JSON file for the website.

Input : DEST/agg_all.npz   (aggregate.py --combine)
Output: OUT/kpis.json

Definitions (country c, directed move c->x in a week = mean Goldstein score of c's events toward x, defined when >= MIN_N events;
a move is "cooperative" when the mean is > 0). Every KPI is computed over a trailing 52-week window ending at each quarter end.
  tone            mean Goldstein score of all events c directs at other countries
  reciprocity     beta in  G(c->x,t) = a_cx + rho*G(c->x,t-1) + beta*G(x->c,t-1)   (partner fixed effects inside the window)
  steadiness      rho in the same regression (how much c simply continues what it was doing)
  second_chances  P(c cooperates next week | both c and x were in conflict this week)
  breaks_peace    P(c turns conflictual next week | both c and x were cooperating this week)
  walk_the_talk   share of c's cooperative events that are material (aid, trade, deals, joint action) rather than verbal
Weeks with fewer than MIN_DAYS_PER_WEEK days of data (GDELT outages) are excluded from every statistic and reported as gaps.
Projections: damped mean reversion (or persistence, whichever had the lower backtest error for that KPI), 1-4 quarters ahead.
Intervals are empirical quantiles of the out-of-sample errors of the same model (rolling origin), not a theoretical formula.
"""
import argparse, datetime, json, os
import numpy as np

MIN_N = 3
MIN_DAYS_PER_WEEK = 4
WINDOW = 52
STEP = 13
M_TOP = 120
MIN_OBS_REG = 150
MIN_OBS_PROP = 40
HORIZONS = (1, 2, 3, 4)
NET_NODES = 36
# Codes in the event data that are broad groupings, not countries. They are left out of every country list.
EXCLUDE = {"AFR", "WST"}
NET_MIN_EVENTS = 300
DYAD_WEEKS = 156
DYAD_MIN_WEEKS = 60
DYAD_MIN_TRANSITIONS = 50
EPOCH = np.datetime64("1970-01-01")

NAMES = {
    "USA": "United States", "CHN": "China", "RUS": "Russia", "GBR": "United Kingdom", "FRA": "France", "DEU": "Germany", "IND": "India", "JPN": "Japan", "ISR": "Israel",
    "IRN": "Iran", "UKR": "Ukraine", "TUR": "Turkey", "SAU": "Saudi Arabia", "EGY": "Egypt", "PAK": "Pakistan", "AUS": "Australia", "CAN": "Canada", "BRA": "Brazil",
    "KOR": "South Korea", "PRK": "North Korea", "SYR": "Syria", "IRQ": "Iraq", "AFG": "Afghanistan", "ITA": "Italy", "ESP": "Spain", "NGA": "Nigeria", "ZAF": "South Africa",
    "MEX": "Mexico", "IDN": "Indonesia", "THA": "Thailand", "PHL": "Philippines", "VNM": "Vietnam", "MYS": "Malaysia", "SGP": "Singapore", "POL": "Poland", "NLD": "Netherlands",
    "BEL": "Belgium", "SWE": "Sweden", "NOR": "Norway", "CHE": "Switzerland", "ARE": "United Arab Emirates", "QAT": "Qatar", "KWT": "Kuwait", "JOR": "Jordan", "LBN": "Lebanon",
    "YEM": "Yemen", "LBY": "Libya", "SDN": "Sudan", "ETH": "Ethiopia", "KEN": "Kenya", "SOM": "Somalia", "COD": "DR Congo", "SSD": "South Sudan", "VEN": "Venezuela",
    "COL": "Colombia", "ARG": "Argentina", "CHL": "Chile", "CUB": "Cuba", "PER": "Peru", "GRC": "Greece", "ROU": "Romania", "HUN": "Hungary", "CZE": "Czechia",
    "BLR": "Belarus", "GEO": "Georgia", "ARM": "Armenia", "AZE": "Azerbaijan", "KAZ": "Kazakhstan", "UZB": "Uzbekistan", "MMR": "Myanmar", "BGD": "Bangladesh",
    "LKA": "Sri Lanka", "NPL": "Nepal", "TWN": "Taiwan", "NZL": "New Zealand", "IRL": "Ireland", "PRT": "Portugal", "AUT": "Austria", "DNK": "Denmark", "FIN": "Finland",
    "SRB": "Serbia", "HRV": "Croatia", "BGR": "Bulgaria", "MAR": "Morocco", "DZA": "Algeria", "TUN": "Tunisia", "GHA": "Ghana", "UGA": "Uganda", "TZA": "Tanzania",
    "ZWE": "Zimbabwe", "MLI": "Mali", "NER": "Niger", "BFA": "Burkina Faso", "CMR": "Cameroon", "HTI": "Haiti", "PSE": "Palestinian territories", "EUR": "Europe (as coded in the data)",
    "ISL": "Iceland", "LTU": "Lithuania", "LVA": "Latvia", "EST": "Estonia", "SVK": "Slovakia", "SVN": "Slovenia", "ALB": "Albania", "MDA": "Moldova", "KGZ": "Kyrgyzstan",
    "TJK": "Tajikistan", "TKM": "Turkmenistan", "MNG": "Mongolia", "KHM": "Cambodia", "LAO": "Laos", "BHR": "Bahrain", "OMN": "Oman", "ECU": "Ecuador", "BOL": "Bolivia",
}

KPIS = [
    ("tone", "Tone toward others", "Average friendliness of what a country does and says toward other countries (-10 hostile, +10 friendly).", "higher_better", "mean Goldstein score of the events the country directs at others"),
    ("second_chances", "Second chances", "When a country and a partner are both in conflict, how often does the country return to cooperating the following week?", "higher_better", "P(cooperates next week | both in conflict this week)"),
    ("breaks_peace", "Breaks the peace", "When a country and a partner are both cooperating, how often does the country turn conflictual the following week?", "lower_better", "P(conflictual next week | both cooperating this week)"),
    ("walk_the_talk", "Walks the talk", "Of a country's cooperative events, how many are real actions (aid, trade, deals, joint operations) rather than words (statements, appeals, meetings)?", "higher_better", "material cooperation / (verbal + material cooperation)"),
    ("reciprocity", "Tit-for-tat reflex", "How strongly a country copies its partner's behaviour from the previous week, beyond simply continuing what it was already doing.", "neutral", "coefficient on the partner's previous-week score in a regression with the country's own previous-week score"),
    ("steadiness", "Steadiness", "How much a country simply continues what it did the week before (predictability).", "neutral", "coefficient on the country's own previous-week score in the same regression"),
]
KEYS = [k[0] for k in KPIS]


def iso(days):
    return str(EPOCH + int(days))


def volume_by_code(allc, a, b, v):
    """Events per country code, counting an event once for each of its two actors; codes not in `allc` are ignored."""
    vol = np.zeros(len(allc))
    for arr in (a, b):
        idx = np.searchsorted(allc, arr).clip(max=len(allc) - 1)
        ok = allc[idx] == arr
        np.add.at(vol, idx[ok], v[ok, 7])
    return vol


def build_arrays(day, a, b, v, codes_top, d0, W):
    M = len(codes_top)
    ia, ib = np.searchsorted(codes_top, a), np.searchsorted(codes_top, b)
    ok = (ia < M) & (ib < M) & (codes_top[np.minimum(ia, M - 1)] == a) & (codes_top[np.minimum(ib, M - 1)] == b)
    ia, ib, day, v = ia[ok], ib[ok], day[ok], v[ok]
    wk = ((day - d0) // 7).astype(np.int64)
    flat = (ia.astype(np.int64) * M + ib) * W + wk
    size = M * M * W
    n = np.bincount(flat, weights=v[:, 7], minlength=size).reshape(M, M, W)
    gs = np.bincount(flat, weights=v[:, 4], minlength=size).reshape(M, M, W)
    q = np.zeros((M, W, 4))
    flat_c = ia.astype(np.int64) * W + wk
    for k in range(4):
        q[:, :, k] = np.bincount(flat_c, weights=v[:, k], minlength=M * W).reshape(M, W)
    return n, gs, q


def window_stats(G, Nn, gs, q, t0, t1):
    """Sufficient statistics per country for the window of weeks [t0, t1]. Returns array (M, NSTAT)."""
    M = G.shape[0]
    out = np.zeros((M, 14))
    for c in range(M):
        n_out = Nn[c, :, t0:t1 + 1].sum()
        out[c, 0] = n_out
        out[c, 1] = gs[c, :, t0:t1 + 1].sum()
        out[c, 2] = q[c, t0:t1 + 1, 0].sum()
        out[c, 3] = q[c, t0:t1 + 1, 1].sum()
        y = G[c, :, t0 + 1:t1 + 1]
        x1 = G[c, :, t0:t1]
        x2 = G[:, c, t0:t1]
        okm = np.isfinite(y) & np.isfinite(x1) & np.isfinite(x2)
        cnt = okm.sum(axis=1)
        if cnt.sum() < MIN_OBS_PROP:
            continue
        yy, a1, a2 = np.where(okm, y, 0.0), np.where(okm, x1, 0.0), np.where(okm, x2, 0.0)
        rows = cnt > 0
        my = np.where(rows, yy.sum(1) / np.maximum(cnt, 1), 0.0)[:, None]
        m1 = np.where(rows, a1.sum(1) / np.maximum(cnt, 1), 0.0)[:, None]
        m2 = np.where(rows, a2.sum(1) / np.maximum(cnt, 1), 0.0)[:, None]
        dy, d1, d2 = np.where(okm, yy - my, 0.0), np.where(okm, a1 - m1, 0.0), np.where(okm, a2 - m2, 0.0)
        out[c, 4] = (d1 * d1).sum(); out[c, 5] = (d1 * d2).sum(); out[c, 6] = (d2 * d2).sum()
        out[c, 7] = (d1 * dy).sum(); out[c, 8] = (d2 * dy).sum(); out[c, 9] = okm.sum()
        dd = okm & (x1 <= 0) & (x2 <= 0)
        cc = okm & (x1 > 0) & (x2 > 0)
        out[c, 10] = dd.sum(); out[c, 11] = (dd & (y > 0)).sum()
        out[c, 12] = cc.sum(); out[c, 13] = (cc & (y <= 0)).sum()
    return out


def metrics_from_stats(s):
    """s: (..., 14) -> dict of KPI arrays (NaN when there is too little data)."""
    nan = np.full(s.shape[:-1], np.nan)
    tone = np.where(s[..., 0] >= 200, s[..., 1] / np.maximum(s[..., 0], 1), nan)
    walk = np.where((s[..., 2] + s[..., 3]) >= 100, s[..., 3] / np.maximum(s[..., 2] + s[..., 3], 1), nan)
    sec = np.where(s[..., 10] >= MIN_OBS_PROP, s[..., 11] / np.maximum(s[..., 10], 1), nan)
    brk = np.where(s[..., 12] >= MIN_OBS_PROP, s[..., 13] / np.maximum(s[..., 12], 1), nan)
    a, b_, c_, d, e = s[..., 4], s[..., 5], s[..., 6], s[..., 7], s[..., 8]
    det = a * c_ - b_ * b_
    good = (s[..., 9] >= MIN_OBS_REG) & (np.abs(det) > 1e-9)
    safe = np.where(good, det, 1.0)
    rho = np.where(good, (c_ * d - b_ * e) / safe, nan)
    beta = np.where(good, (a * e - b_ * d) / safe, nan)
    return {"tone": tone, "second_chances": sec, "breaks_peace": brk, "walk_the_talk": walk, "reciprocity": beta, "steadiness": rho}


def backtest(S):
    """S: (C, K) quarterly KPI values. Returns (best model per horizon, params, errors, skill)."""
    C, K = S.shape
    res = {}
    for h in HORIZONS:
        errs = {"persistence": [], "reversion": []}
        origins = list(range(16, K - h))
        phi_hist = []
        for k0 in origins:
            m_all = np.array([np.nanmean(S[:, :j + 1], axis=1) for j in range(k0 + 1)]).T  # expanding mean per country
            xs, ys = [], []
            for j in range(8, k0 - h + 1):
                xs.append(S[:, j] - m_all[:, j]); ys.append(S[:, j + h] - m_all[:, j])
            if not xs:
                continue
            xs, ys = np.concatenate(xs), np.concatenate(ys)
            ok = np.isfinite(xs) & np.isfinite(ys)
            if ok.sum() < 30 or (xs[ok] @ xs[ok]) == 0:
                continue
            phi = float((xs[ok] @ ys[ok]) / (xs[ok] @ xs[ok]))
            phi = min(max(phi, 0.0), 1.0)
            truth, last, m = S[:, k0 + h], S[:, k0], m_all[:, k0]
            okc = np.isfinite(truth) & np.isfinite(last) & np.isfinite(m)
            errs["persistence"].append(np.abs(last[okc] - truth[okc]))
            errs["reversion"].append(np.abs(m[okc] + phi * (last[okc] - m[okc]) - truth[okc]))
            phi_hist.append(phi)
        if not errs["persistence"]:
            res[h] = None
            continue
        mae = {k: float(np.concatenate(v).mean()) for k, v in errs.items()}
        best = min(mae, key=mae.get)
        e = np.concatenate(errs[best])
        res[h] = {"best": best, "mae": mae, "skillVsPersistence": float(1 - mae[best] / mae["persistence"]), "q80": float(np.quantile(e, 0.8)), "q95": float(np.quantile(e, 0.95)),
                  "cases": int(len(e)), "phiLatest": phi_hist[-1] if phi_hist else None}
    return res


def project(series, bt):
    """series: (K,) latest-origin projection for each horizon."""
    k0 = len(series) - 1
    last = series[k0]
    m = np.nanmean(series)
    out = {}
    for h, r in bt.items():
        if r is None or not np.isfinite(last):
            continue
        p = last if r["best"] == "persistence" else m + (r["phiLatest"] if r["phiLatest"] is not None else 1.0) * (last - m)
        out[str(h)] = {"value": float(p), "lo80": float(p - r["q80"]), "hi80": float(p + r["q80"]), "lo95": float(p - r["q95"]), "hi95": float(p + r["q95"])}
    return out


def r3(x):
    return None if x is None or not np.isfinite(x) else round(float(x), 3)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("dest")
    ap.add_argument("--out", default=None)
    ap.add_argument("--top-countries", type=int, default=60, help="countries written to the site file")
    args = ap.parse_args()
    out_dir = args.out or os.path.join(args.dest, "results")
    os.makedirs(out_dir, exist_ok=True)
    z = np.load(os.path.join(args.dest, "agg_all.npz"))
    day, a, b, v = z["day"], z["a"], z["b"], z["v"]
    d0, d1 = int(day.min()), int(day.max())
    W = (d1 - d0) // 7 + 1
    # countries by total activity
    allc = np.unique(np.concatenate([a, b]))
    allc = allc[~np.isin(allc, list(EXCLUDE))]
    vol = volume_by_code(allc, a, b, v)
    top = np.sort(allc[np.argsort(-vol)[:M_TOP]])
    M = len(top)
    n, gs, q = build_arrays(day, a, b, v, top, d0, W)
    # week coverage: days with data per week
    days_present = np.zeros(W)
    ud = np.unique(day)
    np.add.at(days_present, ((ud - d0) // 7).astype(int), 1)
    week_ok = days_present >= MIN_DAYS_PER_WEEK
    n[:, :, ~week_ok] = 0; gs[:, :, ~week_ok] = 0; q[:, ~week_ok, :] = 0
    G = np.where(n >= MIN_N, gs / np.maximum(n, 1), np.nan)
    gaps, i = [], 0
    last_full = int(np.max(np.nonzero(days_present >= 7)[0]))   # the newest week may be incomplete; windows end at the last complete week
    while i <= last_full:
        if not week_ok[i]:
            j = i
            while j + 1 <= last_full and not week_ok[j + 1]:
                j += 1
            gaps.append({"from": iso(d0 + 7 * i), "to": iso(d0 + 7 * j + 6), "weeks": j - i + 1}); i = j + 1
        else:
            i += 1
    ends = list(range(last_full, WINDOW - 1, -STEP))[::-1]
    K = len(ends)
    print(f"countries {M}, weeks {W}, windows {K}, excluded weeks {int((~week_ok).sum())}")
    stats = np.zeros((K, M, 14))
    cover = np.zeros(K)
    for k, e in enumerate(ends):
        stats[k] = window_stats(G, n, gs, q, e - WINDOW + 1, e)
        cover[k] = week_ok[e - WINDOW + 1:e + 1].mean()
    per_country = metrics_from_stats(stats)               # each (K, M)
    world = metrics_from_stats(stats.sum(axis=1))         # each (K,)
    # backtest per KPI over countries (pooled)
    bts, proj_c, proj_w = {}, {}, {}
    for key in KEYS:
        S = per_country[key].T                            # (M, K)
        keep = np.isfinite(S).sum(axis=1) >= K - 4
        bts[key] = backtest(S[keep])
        proj_c[key] = [project(S[c], bts[key]) if keep[c] else {} for c in range(M)]
        proj_w[key] = project(world[key], bts[key])
    # country list for the site: top by outgoing volume in the latest year
    latest_vol = stats[-1][:, 0]
    order = [c for c in np.argsort(-latest_vol) if latest_vol[c] > 0][: args.top_countries]
    dates = [iso(d0 + 7 * e + 6) for e in ends]
    # Network of the busiest countries: how friendly each pair has been over the latest window versus a year earlier (both directions pooled).
    net_idx = [int(c) for c in order[:NET_NODES]]
    t1_ = ends[-1]; t0_ = t1_ - WINDOW + 1
    p1_ = t0_ - 1; p0_ = p1_ - WINDOW + 1
    edges = []
    for ai, a_ in enumerate(net_idx):
        for b_ in net_idx[ai + 1:]:
            n_now = n[a_, b_, t0_:t1_ + 1].sum() + n[b_, a_, t0_:t1_ + 1].sum()
            if n_now < NET_MIN_EVENTS:
                continue
            tone_now = (gs[a_, b_, t0_:t1_ + 1].sum() + gs[b_, a_, t0_:t1_ + 1].sum()) / n_now
            n_bef = (n[a_, b_, p0_:p1_ + 1].sum() + n[b_, a_, p0_:p1_ + 1].sum()) if p0_ >= 0 else 0
            tone_bef = ((gs[a_, b_, p0_:p1_ + 1].sum() + gs[b_, a_, p0_:p1_ + 1].sum()) / n_bef) if n_bef >= NET_MIN_EVENTS else None
            edges.append({"a": str(top[a_]), "b": str(top[b_]), "tone": r3(tone_now), "toneYearAgo": r3(tone_bef), "events": int(n_now)})
    network = {"windowEnd": dates[-1], "nodes": [str(top[c]) for c in net_idx], "edges": edges}

    # Memory-one behaviour of each side in every busy pair: how often a side cooperates in week t given what both sides did in week t-1.
    # Two calibration windows: the last three years (most relevant, but sparse) and the whole record (more weeks, older behavior).
    def memory_one(a_, b_, t0, t1):
        ga, gb = G[a_, b_, t0:t1 + 1], G[b_, a_, t0:t1 + 1]
        ok = np.isfinite(ga) & np.isfinite(gb)
        if ok.sum() < DYAD_MIN_WEEKS:
            return None
        ca, cb = (ga > 0).astype(int), (gb > 0).astype(int)
        both = ok[:-1] & ok[1:]
        if both.sum() < DYAD_MIN_TRANSITIONS:
            return None
        sa_prev = ((1 - ca) * 2 + (1 - cb))[:-1][both]   # (own, other) as seen by a: 0 CC, 1 CD, 2 DC, 3 DD
        sb_prev = ((1 - cb) * 2 + (1 - ca))[:-1][both]
        na = np.bincount(sa_prev, minlength=4); ncoop_a = np.bincount(sa_prev, weights=ca[1:][both], minlength=4)
        nb = np.bincount(sb_prev, minlength=4); ncoop_b = np.bincount(sb_prev, weights=cb[1:][both], minlength=4)
        joint = ((1 - ca) * 2 + (1 - cb))[ok]
        share = np.bincount(joint, minlength=4) / max(len(joint), 1)
        last = int(np.nonzero(ok)[0][-1])
        return {"from": iso(d0 + 7 * t0 + 6), "weeks": int(ok.sum()), "transitions": int(both.sum()), "observed": [r3(x) for x in share],
                "last": {"state": int(joint[-1]), "weekEnd": iso(d0 + 7 * (t0 + last) + 6)},
                "sideA": {"n": [int(x) for x in na], "c": [int(x) for x in ncoop_a], "m": r3(ca[ok].mean())},
                "sideB": {"n": [int(x) for x in nb], "c": [int(x) for x in ncoop_b], "m": r3(cb[ok].mean())},
                "tone": r3(((ga[ok] + gb[ok]) / 2).mean())}
    t1m = ends[-1]
    pair_rows = []
    for ai, a_ in enumerate(net_idx):
        for b_ in net_idx[ai + 1:]:
            rec, full = memory_one(a_, b_, t1m - DYAD_WEEKS + 1, t1m), memory_one(a_, b_, 0, t1m)
            if rec is None and full is None:
                continue
            pair_rows.append({"a": str(top[a_]), "b": str(top[b_]), "recent": rec, "all": full})
    dyads = {"meta": {"to": dates[-1], "recentWeeks": DYAD_WEEKS, "states": ["CC", "CD", "DC", "DD"],
                      "note": "State = (this side, the other side) in the previous week, C = cooperative (mean Goldstein score above zero), D otherwise. c/n = how often this side cooperated the next week."}, "pairs": pair_rows}
    with open(os.path.join(out_dir, "dyads.json"), "w", encoding="utf-8") as f:
        json.dump(dyads, f, separators=(",", ":"))
    print("dyads:", len(pair_rows), "pairs")
    result = {
        "meta": {"generatedAtUtc": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "source": "GDELT 1.0 daily event files (machine-coded news events)",
                 "dataFrom": iso(d0), "dataTo": iso(d1), "windowWeeks": WINDOW, "stepWeeks": STEP, "countriesAnalysed": int(M), "dataGaps": gaps,
                 "windowCoverage": [r3(c) for c in cover], "windowEnds": dates, "version": "kpi-2026-12-10.1",
                 "notes": ["Weeks with fewer than %d days of data are excluded from every statistic." % MIN_DAYS_PER_WEEK,
                           "Projections are damped mean reversion or persistence, whichever had the lower out-of-sample error; intervals are empirical error quantiles.",
                           "Shadow of the future is not yet measured: it needs treaty and institutional data, not event counts."]},
        "kpis": [{"id": k, "title": t, "plain": p, "direction": d, "formula": f,
                  "backtest": {str(h): ({"model": r["best"], "skillVsPersistence": r3(r["skillVsPersistence"]), "q80": r3(r["q80"]), "q95": r3(r["q95"]), "cases": r["cases"], "mae": {m: r3(x) for m, x in r["mae"].items()}} if r else None) for h, r in bts[k].items()}}
                 for k, t, p, d, f in KPIS],
        "world": {k: {"series": [r3(x) for x in world[k]], "projection": {h: {m: r3(x) for m, x in pv.items()} for h, pv in proj_w[k].items()}} for k in KEYS},
        "network": network,
        "countries": [{"code": str(top[c]), "name": NAMES.get(str(top[c]), str(top[c])), "eventsLatestYear": int(latest_vol[c]),
                       "kpis": {k: {"series": [r3(x) for x in per_country[k][:, c]], "projection": {h: {m: r3(x) for m, x in pv.items()} for h, pv in proj_c[k][c].items()}} for k in KEYS}}
                      for c in order],
    }
    with open(os.path.join(out_dir, "kpis.json"), "w", encoding="utf-8") as f:
        json.dump(result, f, separators=(",", ":"))
    print("wrote", os.path.join(out_dir, "kpis.json"), os.path.getsize(os.path.join(out_dir, "kpis.json")) // 1024, "KB")
    print("gaps:", gaps)
    for k in KEYS:
        print(f"{k:15s} world latest {r3(world[k][-1])}  first {r3(world[k][0])}  | h1 skill {r3((bts[k][1] or {}).get('skillVsPersistence'))} h4 skill {r3((bts[k][4] or {}).get('skillVsPersistence'))} best4 {(bts[k][4] or {}).get('best')}")


if __name__ == "__main__":
    main()
