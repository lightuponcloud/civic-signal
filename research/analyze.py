#!/usr/bin/env python3
"""Step 2: Prisoner's-dilemma metrics from GDELT 1.0 event aggregates, with charts.

Research tooling (server side, Python 3 + numpy). Not part of the deployed site.
Input : DEST/agg_all.npz  (from aggregate.py --combine)
Output: OUT/results.json, OUT/*.svg

Mapping of event data to the game (an ASSUMPTION, stated here so it can be criticised):
  * A "move" of country A toward country B in a week is the mean Goldstein score of the events A->B that week
    (needs >= MIN_N events). Move = Cooperate (C) if the mean is > 0, else Defect (D).
  * A dyad-week state is (move of A, move of B): CC, CD, DC or DD.
Metrics (each is a named property from Axelrod's tournaments):
  reciprocity (retaliation + niceness): beta in  G_A(t) = a + rho*G_A(t-1) + beta*G_B(t-1)   [beta>0: tit-for-tat-like]
  clarity / inertia                    : rho in the same regression
  forgiveness                          : P(leave mutual defection next week | DD)
  first-defection rate                 : P(leave mutual cooperation next week | CC)
  echo                                 : share of weeks in DD, and mean length of DD runs
  shadow of the future (proxy)         : w = P(dyad active next week | active this week), active = >= ACTIVE_N events
Pre-declared tests (computed once, all reported, none dropped):
  H1 shadow vs outcome, H2 reciprocity vs outcome, H3 forgiveness vs outcome, H4 first-defection vs outcome, H5 clarity vs outcome
  (outcome = mean joint Goldstein of the dyad). Spearman rho with a dyad-bootstrap 95% interval.
Also: out-of-sample backtest of next-quarter outcome against the persistence baseline.
"""
import argparse, json, math, os
import numpy as np

MIN_N = 3           # events needed for a directed weekly move to be defined
ACTIVE_N = 10       # events (both directions) for a dyad-week to count as "active"
MIN_DIR_EVENTS = 1500   # per direction over the whole period, to be an analysed dyad
MIN_PAIR_WEEKS = 150    # weeks with both moves defined
EPOCH = np.datetime64("1970-01-01")


def rank(x):
    o = np.argsort(x, kind="mergesort")
    r = np.empty(len(x)); r[o] = np.arange(len(x))
    xs = x[o]; i = 0
    while i < len(xs):
        j = i
        while j + 1 < len(xs) and xs[j + 1] == xs[i]:
            j += 1
        r[o[i:j + 1]] = (i + j) / 2.0
        i = j + 1
    return r


def spearman(x, y):
    m = np.isfinite(x) & np.isfinite(y)
    if m.sum() < 8:
        return float("nan")
    return float(np.corrcoef(rank(x[m]), rank(y[m]))[0, 1])


def partial_spearman(x, y, z):
    m = np.isfinite(x) & np.isfinite(y) & np.isfinite(z)
    if m.sum() < 10:
        return float("nan")
    rx, ry, rz = rank(x[m]), rank(y[m]), rank(z[m])
    def res(a, c):
        c = c - c.mean(); return (a - a.mean()) - (c @ (a - a.mean())) / (c @ c) * c
    return float(np.corrcoef(res(rx, rz), res(ry, rz))[0, 1])


def boot_ci(fn, n, reps=1000, seed=7):
    rng = np.random.default_rng(seed)
    vals = []
    for _ in range(reps):
        idx = rng.integers(0, n, n)
        v = fn(idx)
        if np.isfinite(v):
            vals.append(v)
    return [float(np.percentile(vals, 2.5)), float(np.percentile(vals, 97.5))] if len(vals) > 50 else [float("nan")] * 2


def cluster_ols(y, X, cl):
    """OLS (no intercept; inputs already demeaned) with cluster-robust standard errors."""
    XtX = X.T @ X
    inv = np.linalg.inv(XtX)
    b = inv @ (X.T @ y)
    e = y - X @ b
    _, ci = np.unique(cl, return_inverse=True)
    G = ci.max() + 1
    S = np.zeros((G, X.shape[1]))
    for k in range(X.shape[1]):
        S[:, k] = np.bincount(ci, weights=X[:, k] * e, minlength=G)
    meat = S.T @ S
    V = inv @ meat @ inv * (G / max(G - 1, 1))
    return b, np.sqrt(np.diag(V)), G


def demean(arr, grp):
    _, gi = np.unique(grp, return_inverse=True)
    cnt = np.bincount(gi)
    out = np.empty_like(arr, dtype=float)
    if arr.ndim == 1:
        return arr - (np.bincount(gi, weights=arr) / cnt)[gi]
    for k in range(arr.shape[1]):
        out[:, k] = arr[:, k] - (np.bincount(gi, weights=arr[:, k]) / cnt)[gi]
    return out


# ---------- charts (hand-written SVG, no plotting dependency) ----------
BG, FG, MUTED, GRID = "#0d1520", "#e9eff6", "#aebccc", "#2b3b52"
COL = ["#66d9ef", "#ffcb6b", "#8ee59a", "#ff9a9a", "#c3b0ff", "#7fe3c4"]


def esc(s):
    return str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


class Svg:
    def __init__(self, title, desc, w=900, h=460, ml=70, mr=24, mt=64, mb=64):
        self.w, self.h, self.ml, self.mr, self.mt, self.mb = w, h, ml, mr, mt, mb
        self.t = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" role="img" aria-labelledby="t d" font-family="system-ui,Segoe UI,Arial,sans-serif">',
                  f'<title id="t">{esc(title)}</title><desc id="d">{esc(desc)}</desc>',
                  f'<rect width="{w}" height="{h}" fill="{BG}"/>',
                  f'<text x="{ml}" y="30" fill="{FG}" font-size="20" font-weight="700">{esc(title)}</text>']

    def sx(self, x, lo, hi):
        return self.ml + (x - lo) / ((hi - lo) or 1) * (self.w - self.ml - self.mr)

    def sy(self, y, lo, hi):
        return self.h - self.mb - (y - lo) / ((hi - lo) or 1) * (self.h - self.mt - self.mb)

    def axes(self, xlo, xhi, ylo, yhi, xt, yt, xlabel, ylabel, xfmt=lambda v: f"{v:g}", yfmt=lambda v: f"{v:g}"):
        for v in yt:
            y = self.sy(v, ylo, yhi)
            self.t.append(f'<line x1="{self.ml}" x2="{self.w - self.mr}" y1="{y:.1f}" y2="{y:.1f}" stroke="{GRID}"/><text x="{self.ml - 8}" y="{y + 4:.1f}" fill="{MUTED}" font-size="12" text-anchor="end">{esc(yfmt(v))}</text>')
        for v in xt:
            x = self.sx(v, xlo, xhi)
            self.t.append(f'<line x1="{x:.1f}" x2="{x:.1f}" y1="{self.mt}" y2="{self.h - self.mb}" stroke="{GRID}" stroke-dasharray="2 4"/><text x="{x:.1f}" y="{self.h - self.mb + 18}" fill="{MUTED}" font-size="12" text-anchor="middle">{esc(xfmt(v))}</text>')
        self.t.append(f'<text x="{(self.ml + self.w - self.mr) / 2}" y="{self.h - 14}" fill="{MUTED}" font-size="13" text-anchor="middle">{esc(xlabel)}</text>')
        self.t.append(f'<text transform="translate(16 {(self.mt + self.h - self.mb) / 2}) rotate(-90)" fill="{MUTED}" font-size="13" text-anchor="middle">{esc(ylabel)}</text>')

    def legend(self, items):
        x = self.ml
        for i, (name, c) in enumerate(items):
            self.t.append(f'<rect x="{x}" y="42" width="14" height="4" fill="{c}"/><text x="{x + 20}" y="48" fill="{FG}" font-size="12">{esc(name)}</text>')
            x += 28 + 7 * len(name)

    def line(self, xs, ys, xlo, xhi, ylo, yhi, color, dash=""):
        pts = " ".join(f"{self.sx(x, xlo, xhi):.1f},{self.sy(y, ylo, yhi):.1f}" for x, y in zip(xs, ys) if np.isfinite(y))
        self.t.append(f'<polyline points="{pts}" fill="none" stroke="{color}" stroke-width="2.5" {("stroke-dasharray=" + chr(34) + dash + chr(34)) if dash else ""}/>')

    def band(self, xs, lo, hi, xlo, xhi, ylo, yhi, color):
        top = [(self.sx(x, xlo, xhi), self.sy(h, ylo, yhi)) for x, h in zip(xs, hi) if np.isfinite(h)]
        bot = [(self.sx(x, xlo, xhi), self.sy(l, ylo, yhi)) for x, l in zip(xs, lo) if np.isfinite(l)][::-1]
        pts = " ".join(f"{a:.1f},{b:.1f}" for a, b in top + bot)
        self.t.append(f'<polygon points="{pts}" fill="{color}" fill-opacity="0.22"/>')

    def save(self, path):
        with open(path, "w", encoding="utf-8") as f:
            f.write("\n".join(self.t + ["</svg>"]))


def main():
    global MIN_PAIR_WEEKS, MIN_DIR_EVENTS
    ap = argparse.ArgumentParser()
    ap.add_argument("dest")
    ap.add_argument("--out", default=None)
    ap.add_argument("--watch", default=None, help="JSON file with list of [A,B] CAMEO codes")
    ap.add_argument("--min-weeks", type=int, default=MIN_PAIR_WEEKS)
    ap.add_argument("--panel", type=int, default=0, help="restrict to the N most active dyads (fixed composition robustness check)")
    ap.add_argument("--min-dir", type=int, default=MIN_DIR_EVENTS)
    ap.add_argument("--from", dest="dfrom", default=None, help="first day YYYYMMDD (debugging on a partial download)")
    ap.add_argument("--to", dest="dto", default=None)
    args = ap.parse_args()
    MIN_PAIR_WEEKS, MIN_DIR_EVENTS = args.min_weeks, args.min_dir
    out = args.out or os.path.join(args.dest, "results")
    os.makedirs(out, exist_ok=True)
    z = np.load(os.path.join(args.dest, "agg_all.npz"))
    day, a, b, v = z["day"], z["a"], z["b"], z["v"]
    if args.dfrom or args.dto:
        f_ = (np.datetime64(f"{args.dfrom[:4]}-{args.dfrom[4:6]}-{args.dfrom[6:]}") - EPOCH).astype(int) if args.dfrom else day.min()
        t_ = (np.datetime64(f"{args.dto[:4]}-{args.dto[4:6]}-{args.dto[6:]}") - EPOCH).astype(int) if args.dto else day.max()
        keep_ = (day >= f_) & (day <= t_)
        day, a, b, v = day[keep_], a[keep_], b[keep_], v[keep_]
    d0 = int(day.min())
    W = int((day.max() - d0) // 7) + 1
    wk = ((day - d0) // 7).astype(np.int64)
    codes = np.unique(np.concatenate([a, b]))
    K = len(codes)
    ia, ib = np.searchsorted(codes, a), np.searchsorted(codes, b)
    week_start = EPOCH + (d0 + 7 * np.arange(W)).astype("timedelta64[D]")
    week_year = week_start.astype("datetime64[Y]").astype(int) + 1970
    years = sorted(set(week_year.tolist()))
    res = {"meta": {"days": int(day.max() - d0 + 1), "firstDay": str(EPOCH + int(d0)), "lastDay": str(EPOCH + int(day.max())), "weeks": W, "countryCodes": int(K),
                    "assumptions": {"minEventsPerMove": MIN_N, "activeEvents": ACTIVE_N, "move": "mean Goldstein of events A->B in week; C if >0"}}}

    # ---- global yearly shares (all interstate directed events) ----
    yr_day = (EPOCH + day.astype("timedelta64[D]")).astype("datetime64[Y]").astype(int) + 1970
    g = {}
    for y in years:
        m = yr_day == y
        q = v[m][:, :4].sum(axis=0)
        n = q.sum()
        if n == 0:
            continue
        g[y] = {"events": int(n), "verbalCoop": q[0] / n, "materialCoop": q[1] / n, "verbalConflict": q[2] / n, "materialConflict": q[3] / n,
                "coopShare": (q[0] + q[1]) / n, "meanGoldstein": v[m][:, 4].sum() / v[m][:, 7].sum()}
    res["globalByYear"] = g

    # ---- weekly directed matrices for analysed dyads ----
    lo, hi = np.minimum(ia, ib), np.maximum(ia, ib)
    pair = lo * K + hi
    dirn = (ia > ib).astype(np.int64)  # 0: low->high code, 1: high->low
    key = (pair * 2 + dirn) * W + wk
    uk, inv = np.unique(key, return_inverse=True)
    S = np.zeros((len(uk), 8))
    for c in range(8):
        S[:, c] = np.bincount(inv, weights=v[:, c], minlength=len(uk))
    pd_ = uk // W
    uwk = uk % W
    upair, udir = pd_ // 2, pd_ % 2
    tot = {}
    for p, d, n in zip(upair, udir, S[:, 7]):
        tot[(p, d)] = tot.get((p, d), 0) + n
    pairs = sorted({p for (p, d) in tot if tot.get((p, 0), 0) >= MIN_DIR_EVENTS and tot.get((p, 1), 0) >= MIN_DIR_EVENTS})
    pidx = {p: i for i, p in enumerate(pairs)}
    P = len(pairs)
    G = np.full((P, 2, W), np.nan)
    N = np.zeros((P, 2, W))
    for p, d, t, row in zip(upair, udir, uwk, S):
        i = pidx.get(p)
        if i is None:
            continue
        N[i, d, t] = row[7]
        if row[7] >= MIN_N:
            G[i, d, t] = row[4] / row[7]
    names = [f"{codes[p // K]}-{codes[p % K]}" for p in pairs]
    if args.panel:
        # Robustness: keep a FIXED set of the most active dyads so that yearly changes cannot come from a changing mix of dyads.
        top = np.argsort(-N.sum(axis=(1, 2)))[: args.panel]
        top = np.sort(top)
        G, N, names = G[top], N[top], [names[i] for i in top]
        P = len(names)
        res["meta"]["panel"] = {"topDyadsByVolume": int(args.panel)}
    res["meta"]["analysedDyads"] = P
    print(f"dyads analysed: {P}")

    # ---- reciprocity regression: pooled, by year, with dyad-direction fixed effects, cluster-robust by dyad ----
    rows = []
    for d in (0, 1):
        y = G[:, d, 1:]; x1 = G[:, d, :-1]; x2 = G[:, 1 - d, :-1]
        ok = np.isfinite(y) & np.isfinite(x1) & np.isfinite(x2)
        pi, ti = np.nonzero(ok)
        rows.append(np.column_stack([pi, np.full(len(pi), d), ti + 1, y[ok], x1[ok], x2[ok]]))
    R = np.vstack(rows)
    pi, dd, tt, yv, x1v, x2v = R[:, 0].astype(int), R[:, 1].astype(int), R[:, 2].astype(int), R[:, 3], R[:, 4], R[:, 5]
    recip = {}
    for label, mask in [("all", np.ones(len(R), bool))] + [(str(y), week_year[tt] == y) for y in years]:
        if mask.sum() < 500:
            continue
        grp = pi[mask] * 2 + dd[mask]
        Y = demean(yv[mask], grp)
        X = demean(np.column_stack([x1v[mask], x2v[mask]]), grp)
        bta, se, ncl = cluster_ols(Y, X, pi[mask])
        recip[label] = {"rho": float(bta[0]), "rhoSE": float(se[0]), "beta": float(bta[1]), "betaSE": float(se[1]), "obs": int(mask.sum()), "dyads": int(ncl)}
    res["reciprocityByYear"] = recip

    # ---- binary states, echo, forgiveness, first defection ----
    C = G > 0
    valid = np.isfinite(G[:, 0]) & np.isfinite(G[:, 1])
    state = np.where(valid, np.where(C[:, 0], np.where(C[:, 1], 0, 1), np.where(C[:, 1], 2, 3)), -1)  # 0 CC,1 CD,2 DC,3 DD
    byyear = {}
    for y in years:
        m = week_year == y
        s = state[:, m]
        vv = s >= 0
        n = vv.sum()
        if n < 500:
            continue
        # transitions inside the year
        a_, b_ = state[:, :-1], state[:, 1:]
        tm = np.zeros(W - 1, bool); tm[:] = (week_year[:-1] == y)
        dd_now = (a_ == 3) & (b_ >= 0) & tm[None, :]
        cc_now = (a_ == 0) & (b_ >= 0) & tm[None, :]
        byyear[str(y)] = {"dyadWeeks": int(n), "CC": float((s == 0).sum() / n), "mixed": float(((s == 1) | (s == 2)).sum() / n), "DD": float((s == 3).sum() / n),
                          "escapeFromDD": float(((b_ != 3) & dd_now).sum() / max(dd_now.sum(), 1)), "leaveCC": float(((b_ != 0) & cc_now).sum() / max(cc_now.sum(), 1))}
    res["statesByYear"] = byyear

    # ---- dyad-level properties ----
    # Properties are computed on a time window; the PRIMARY test uses properties from the first half of the period and
    # the outcome from the second half (does the property predict later results?). The same-window version is kept as a
    # descriptive check only, because the states and the outcome are built from the same Goldstein values (partly circular).
    def props(i, w0, w1):
        s = state[i, w0:w1]; Gi = G[i, :, w0:w1]; Ni = N[i, :, w0:w1]
        vv = s >= 0
        if vv.sum() < MIN_PAIR_WEEKS // 2:
            return None
        act = (Ni[0] + Ni[1]) >= ACTIVE_N
        any_ = (Ni[0] + Ni[1]) > 0
        if not any_.any():
            return None
        first = int(np.argmax(any_)); last = len(any_) - 1 - int(np.argmax(any_[::-1]))
        a_ = act[first:last]; b_ = act[first + 1:last + 1]
        w = float(b_[a_].mean()) if a_.sum() > 20 else float("nan")
        s0, s1 = s[:-1], s[1:]
        dd_n = ((s0 == 3) & (s1 >= 0)).sum(); cc_n = ((s0 == 0) & (s1 >= 0)).sum()
        esc_ = float(((s1 != 3) & (s0 == 3) & (s1 >= 0)).sum() / dd_n) if dd_n >= 20 else float("nan")
        fd = float(((s1 != 0) & (s0 == 0) & (s1 >= 0)).sum() / cc_n) if cc_n >= 20 else float("nan")
        beta = rho = float("nan")
        rr = []
        for d in (0, 1):
            y_ = Gi[d, 1:]; x1_ = Gi[d, :-1]; x2_ = Gi[1 - d, :-1]
            ok = np.isfinite(y_) & np.isfinite(x1_) & np.isfinite(x2_)
            rr.append(np.column_stack([y_[ok], x1_[ok], x2_[ok], np.full(ok.sum(), d)]))
        rr = np.vstack(rr)
        if len(rr) >= 60:
            Yd = demean(rr[:, 0], rr[:, 3]); Xd = demean(rr[:, 1:3], rr[:, 3])
            bb = np.linalg.lstsq(Xd, Yd, rcond=None)[0]
            rho, beta = float(bb[0]), float(bb[1])
        joint = float(np.nanmean((Gi[0] + Gi[1])[vv] / 2))
        return {"weeks": int(vv.sum()), "volume": float(Ni.sum()), "joint": joint, "shadowW": w, "escapeFromDD": esc_, "firstDefection": fd, "beta": beta, "rho": rho,
                "DDshare": float((s == 3).sum() / vv.sum())}

    mid = W // 2
    dy = []       # full-period descriptive properties
    dy_pred = []  # properties from the first half, outcome from the second half
    for i in range(P):
        full = props(i, 0, W)
        if full is None or full["weeks"] < MIN_PAIR_WEEKS:
            continue
        dy.append({"dyad": names[i], **full})
        early, late = props(i, 0, mid), props(i, mid, W)
        if early is not None and late is not None:
            dy_pred.append({"dyad": names[i], **{k: early[k] for k in ("shadowW", "escapeFromDD", "firstDefection", "beta", "rho", "volume")}, "outcomeLater": late["joint"], "outcomeEarly": early["joint"]})
    res["dyads"] = dy
    res["dyadsPredictive"] = dy_pred
    res["meta"]["predictiveSplitWeek"] = {"week": int(mid), "date": str(week_start[mid])}
    if len(dy) < 10 or len(dy_pred) < 10:
        json.dump(res, open(os.path.join(out, "results.json"), "w"), indent=1, default=float)
        print(f"only {len(dy)} dyads met the thresholds; wrote results.json only")
        return
    arr = lambda rows, k: np.array([d[k] for d in rows], dtype=float)
    HYP = [("H1_shadow", "shadowW", "positive"), ("H2_reciprocity", "beta", "positive"), ("H3_forgiveness", "escapeFromDD", "positive"),
           ("H4_first_defection", "firstDefection", "negative"), ("H5_clarity", "rho", "positive")]
    tests, tests_desc = {}, {}
    out_p, vol_p, early_out = arr(dy_pred, "outcomeLater"), np.log10(arr(dy_pred, "volume")), arr(dy_pred, "outcomeEarly")
    out_d, vol_d = arr(dy, "joint"), np.log10(arr(dy, "volume"))
    for tag, k, expect in HYP:
        x = arr(dy_pred, k)
        ci = boot_ci(lambda idx: spearman(x[idx], out_p[idx]), len(dy_pred))
        tests[tag] = {"predictor": k, "theoryExpects": expect, "spearman": spearman(x, out_p), "ci95": ci, "partialControllingLogVolume": partial_spearman(x, out_p, vol_p),
                      "partialControllingEarlierOutcome": partial_spearman(x, out_p, early_out), "n": int(np.isfinite(x).sum())}
        xd = arr(dy, k)
        tests_desc[tag] = {"spearman": spearman(xd, out_d), "ci95": boot_ci(lambda idx: spearman(xd[idx], out_d[idx]), len(dy)), "n": int(np.isfinite(xd).sum())}
    res["tests"] = tests
    res["testsDescriptiveSameWindow"] = tests_desc
    out_ = out_p

    # ---- out-of-sample backtest: next-quarter joint outcome vs persistence ----
    Q = 13
    nq = W // Q
    J = np.full((P, nq), np.nan)
    for i in range(P):
        for q in range(nq):
            sl = slice(q * Q, (q + 1) * Q)
            m = valid[i, sl]
            if m.sum() >= 6:
                J[i, q] = np.nanmean((G[i, 0, sl] + G[i, 1, sl])[m] / 2)
    err = {"persistence": [], "longRunMean": [], "reversion": [], "momentum": []}
    keep = []
    for k in range(16, nq - 1):  # needs >= 18 quarters of history, otherwise the loop is empty and the backtest is skipped
        # parameters from data strictly before quarter k+1 is known (pairs (j,j+1) with j+1 <= k)
        xs, ys = [], []
        for j in range(8, k):
            m_ = np.nanmean(J[:, :j + 1], axis=1)
            xs.append(J[:, j] - m_); ys.append(J[:, j + 1] - m_)
        xs, ys = np.concatenate(xs), np.concatenate(ys)
        ok = np.isfinite(xs) & np.isfinite(ys)
        phi = float((xs[ok] @ ys[ok]) / (xs[ok] @ xs[ok]))
        mom_x, mom_y = [], []
        for j in range(8, k):
            mom_x.append(J[:, j] - J[:, j - 1]); mom_y.append(J[:, j + 1] - J[:, j])
        mx, my = np.concatenate(mom_x), np.concatenate(mom_y)
        ok2 = np.isfinite(mx) & np.isfinite(my)
        gam = float((mx[ok2] @ my[ok2]) / (mx[ok2] @ mx[ok2]))
        last_params = {"reversionPhi": phi, "momentumGamma": gam}
        truth = J[:, k + 1]
        last = J[:, k]
        lr = np.nanmean(J[:, :k + 1], axis=1)
        pred = {"persistence": last, "longRunMean": lr, "reversion": lr + phi * (last - lr), "momentum": last + gam * (last - J[:, k - 1])}
        okk = np.isfinite(truth) & np.isfinite(last) & np.isfinite(lr) & np.isfinite(J[:, k - 1])
        for name, p_ in pred.items():
            err[name].append(np.abs(p_[okk] - truth[okk]))
        keep.append(np.nonzero(okk)[0])
    bt = {}
    if keep:
        allerr = {k: np.concatenate(vv_) for k, vv_ in err.items()}
        base = allerr["persistence"].mean()
        for k, e in allerr.items():
            bt[k] = {"MAE": float(e.mean()), "skillVsPersistence": float(1 - e.mean() / base)}
        res["backtest"] = {"quarterWeeks": Q, "forecastQuarters": int(len(keep)), "cases": int(len(allerr["persistence"])), "models": bt, "finalParameters": last_params,
                           "note": "expanding window; parameters use only earlier quarters; skill = 1 - MAE/MAE(persistence)"}
    else:
        res["backtest"] = {"skipped": "fewer than 18 quarters of data"}

    # ---- watchlist dyads: latest state vs own history ----
    if args.watch and os.path.exists(args.watch):
        wl = json.load(open(args.watch))
        table = []
        for A, B in wl:
            n = f"{min(A, B)}-{max(A, B)}"
            if n not in names:
                table.append({"dyad": f"{A}-{B}", "note": "not in analysed set (code absent or too few events)"}); continue
            i = names.index(n)
            j = (G[i, 0] + G[i, 1]) / 2
            recent = np.nanmean(j[-26:]); hist = j[:-26]
            table.append({"dyad": n, "recent26wJoint": float(recent), "history": {"mean": float(np.nanmean(hist)), "sd": float(np.nanstd(hist))},
                          "z": float((recent - np.nanmean(hist)) / (np.nanstd(hist) or 1)), "DDshareRecent26w": float((state[i, -26:] == 3).sum() / max((state[i, -26:] >= 0).sum(), 1))})
        res["watchlist"] = table

    # ---- charts ----
    ys = [y for y in years if str(y) in byyear]
    s = Svg("Is the world getting more cooperative?", "Share of cooperative events among all coded interstate events, by year, with verbal and material cooperation shown separately.")
    s.axes(ys[0], ys[-1], 0, 0.8, ys, [0, .2, .4, .6, .8], "year (last year may be partial)", "share of interstate events", yfmt=lambda v: f"{int(v * 100)}%")
    s.legend([("cooperation total", COL[0]), ("verbal cooperation", COL[2]), ("material cooperation", COL[1]), ("material conflict", COL[3])])
    s.line(ys, [g[y]["coopShare"] for y in ys], ys[0], ys[-1], 0, .8, COL[0])
    s.line(ys, [g[y]["verbalCoop"] for y in ys], ys[0], ys[-1], 0, .8, COL[2], "6 4")
    s.line(ys, [g[y]["materialCoop"] for y in ys], ys[0], ys[-1], 0, .8, COL[1], "6 4")
    s.line(ys, [g[y]["materialConflict"] for y in ys], ys[0], ys[-1], 0, .8, COL[3])
    s.save(os.path.join(out, "01-cooperation-share.svg"))

    ry = [y for y in ys if str(y) in recip]
    bv = [recip[str(y)]["beta"] for y in ry]; se = [recip[str(y)]["betaSE"] for y in ry]
    top = max(bv[i] + 1.96 * se[i] for i in range(len(ry))) * 1.15; bot = min(0, min(bv[i] - 1.96 * se[i] for i in range(len(ry))) * 1.15)
    s = Svg("Tit-for-tat strength: how much does one side copy the other?", "Yearly reciprocity coefficient with 95% confidence band: effect of the other side's behaviour last week on this side's behaviour this week, controlling for own persistence.")
    s.axes(ry[0], ry[-1], bot, top, ry, list(np.linspace(bot, top, 5)), "year", "reciprocity coefficient (beta)", yfmt=lambda v: f"{v:.2f}")
    s.band(ry, [bv[i] - 1.96 * se[i] for i in range(len(ry))], [bv[i] + 1.96 * se[i] for i in range(len(ry))], ry[0], ry[-1], bot, top, COL[0])
    s.line(ry, bv, ry[0], ry[-1], bot, top, COL[0])
    s.legend([("beta (95% band)", COL[0])])
    s.save(os.path.join(out, "02-reciprocity.svg"))

    ey = [y for y in ys if str(y) in byyear]
    s = Svg("Echo and forgiveness between states", "Yearly share of dyad-weeks in mutual conflict, and the chance of escaping mutual conflict the next week.")
    s.axes(ey[0], ey[-1], 0, 1, ey, [0, .25, .5, .75, 1], "year", "share / probability", yfmt=lambda v: f"{int(v * 100)}%")
    s.legend([("weeks in mutual conflict (echo)", COL[3]), ("escape from mutual conflict (forgiveness)", COL[2]), ("weeks in mutual cooperation", COL[0])])
    s.line(ey, [byyear[str(y)]["DD"] for y in ey], ey[0], ey[-1], 0, 1, COL[3])
    s.line(ey, [byyear[str(y)]["escapeFromDD"] for y in ey], ey[0], ey[-1], 0, 1, COL[2])
    s.line(ey, [byyear[str(y)]["CC"] for y in ey], ey[0], ey[-1], 0, 1, COL[0], "6 4")
    s.save(os.path.join(out, "03-echo-forgiveness.svg"))

    # zoomed view of the mutual-conflict share (the flat 0-100% chart hides year-to-year movement)
    dv = [byyear[str(y)]["DD"] for y in ey]
    zlo, zhi = math.floor(min(dv) * 100 - 1) / 100, math.ceil(max(dv) * 100 + 1) / 100
    s = Svg("Share of country-pair weeks in mutual conflict", "Yearly share of dyad-weeks in which both countries' moves toward each other were conflictual, zoomed to the observed range.")
    s.axes(ey[0], ey[-1], zlo, zhi, ey, list(np.linspace(zlo, zhi, 5)), "year (last year may be partial)", "weeks in mutual conflict", yfmt=lambda v: f"{v * 100:.1f}%")
    s.line(ey, dv, ey[0], ey[-1], zlo, zhi, COL[3])
    for y, d_ in zip(ey, dv):
        s.t.append(f'<circle cx="{s.sx(y, ey[0], ey[-1]):.1f}" cy="{s.sy(d_, zlo, zhi):.1f}" r="4" fill="{COL[3]}"/>')
    s.save(os.path.join(out, "06-mutual-conflict-zoom.svg"))

    # scatter: shadow of the future vs outcome
    xs_ = arr(dy_pred, "shadowW"); okm = np.isfinite(xs_) & np.isfinite(out_)
    if okm.sum() < 3:
        json.dump(res, open(os.path.join(out, "results.json"), "w"), indent=1, default=float)
        print("too little data for the dyad charts; wrote results.json only")
        return
    s = Svg("Does a longer shadow of the future predict better outcomes later?", "Each dot is a pair of countries. Horizontal: how reliably the pair kept interacting in the first half of the period. Vertical: average joint outcome in the second half.", ml=80)
    xlo, xhi = float(np.nanmin(xs_[okm])) - .01, 1.0
    ylo, yhi = float(out_[okm].min()) - .2, float(out_[okm].max()) + .2
    s.axes(xlo, xhi, ylo, yhi, list(np.linspace(xlo, xhi, 6)), list(np.linspace(ylo, yhi, 6)), "first half: chance the pair is still active next week (shadow proxy)", "second half: mean joint Goldstein score", xfmt=lambda v: f"{v:.2f}", yfmt=lambda v: f"{v:.1f}")
    for xv, yv_ in zip(xs_[okm], out_[okm]):
        s.t.append(f'<circle cx="{s.sx(xv, xlo, xhi):.1f}" cy="{s.sy(yv_, ylo, yhi):.1f}" r="3.5" fill="{COL[0]}" fill-opacity="0.7"/>')
    t1 = tests["H1_shadow"]
    s.t.append(f'<text x="{s.w - s.mr}" y="48" fill="{FG}" font-size="13" text-anchor="end">Spearman rho = {t1["spearman"]:.2f} (95% CI {t1["ci95"][0]:.2f} to {t1["ci95"][1]:.2f}), n = {t1["n"]}</text>')
    s.save(os.path.join(out, "04-shadow-vs-outcome.svg"))

    # bars: tests
    labs = ["shadow of the future", "reciprocity", "forgiveness", "first-defection rate", "clarity (persistence)"]
    ks = list(tests.keys())
    s = Svg("Which Axelrod properties predict better outcomes later?", "Rank correlation between each property measured in the first half of the period and the pair\u0027s mean joint outcome in the second half, with 95% bootstrap intervals.", ml=210, h=420)
    xlo, xhi = -1, 1
    s.axes(xlo, xhi, 0, len(ks), [-1, -.5, 0, .5, 1], [], "Spearman rank correlation with later joint outcome", "", xfmt=lambda v: f"{v:g}")
    for i, k in enumerate(ks):
        y = s.mt + 30 + i * 52
        t = tests[k]
        s.t.append(f'<text x="{s.ml - 10}" y="{y + 4}" fill="{FG}" font-size="13" text-anchor="end">{esc(labs[i])}</text>')
        c0, c1 = s.sx(t["ci95"][0], xlo, xhi), s.sx(t["ci95"][1], xlo, xhi)
        s.t.append(f'<line x1="{c0:.1f}" x2="{c1:.1f}" y1="{y}" y2="{y}" stroke="{COL[1]}" stroke-width="3"/><circle cx="{s.sx(t["spearman"], xlo, xhi):.1f}" cy="{y}" r="6" fill="{COL[0]}"/>')
        s.t.append(f'<text x="{s.sx(max(t["ci95"][1], t["spearman"]), xlo, xhi) + 12:.1f}" y="{y + 4}" fill="{MUTED}" font-size="12">{t["spearman"]:+.2f}</text>')
    s.t.append(f'<line x1="{s.sx(0, xlo, xhi):.1f}" x2="{s.sx(0, xlo, xhi):.1f}" y1="{s.mt}" y2="{s.h - s.mb}" stroke="{FG}" stroke-opacity=".5"/>')
    s.save(os.path.join(out, "05-axelrod-properties.svg"))

    json.dump(res, open(os.path.join(out, "results.json"), "w"), indent=1, default=float)
    print(json.dumps({"tests": tests, "backtest": res["backtest"], "reciprocityAll": recip.get("all")}, indent=1, default=float))


if __name__ == "__main__":
    main()
