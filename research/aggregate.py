#!/usr/bin/env python3
"""Step 1: reduce GDELT 1.0 daily event files to per-day directed country-pair aggregates.

Research tooling (server side, Python 3 + numpy). Not part of the deployed site.

Input : DEST/events/YYYYMMDD.export.CSV.zip  (tab-delimited, 58 columns, no header)
Output: DEST/agg/YYYYMMDD.npz               (one small file per day; idempotent)
        DEST/agg_all.npz                    (all days concatenated, after --combine)

For every event whose two actors both carry a country code (and differ), we keep per directed pair (A -> B):
  counts by CAMEO QuadClass (1 verbal cooperation, 2 material cooperation, 3 verbal conflict, 4 material conflict),
  sum of Goldstein scale, sum of AvgTone, sum of NumMentions.
Raw files are never modified. Nothing is stored about articles or people.
"""
import argparse, glob, os, sys, zipfile
from multiprocessing import Pool
import numpy as np

# 0-based column indices of the GDELT 1.0 event table (58 columns).
C_DATE, C_A1, C_A2, C_QUAD, C_GOLD, C_MENT, C_TONE = 1, 7, 17, 29, 30, 31, 34


def parse_day(path):
    """Return dict[(a,b)] -> [q1,q2,q3,q4,gold,tone,ment,n] for one daily file."""
    acc = {}
    bad = 0
    with zipfile.ZipFile(path) as z:
        with z.open(z.namelist()[0]) as f:
            for line in f:
                p = line.rstrip(b"\r\n").split(b"\t")
                if len(p) < 35:
                    bad += 1
                    continue
                a, b = p[C_A1], p[C_A2]
                if len(a) != 3 or len(b) != 3 or a == b:
                    continue
                try:
                    q = int(p[C_QUAD])
                    gold = float(p[C_GOLD]) if p[C_GOLD] else 0.0
                    ment = int(p[C_MENT]) if p[C_MENT] else 1
                    tone = float(p[C_TONE]) if p[C_TONE] else 0.0
                except ValueError:
                    bad += 1
                    continue
                if q < 1 or q > 4:
                    continue
                key = (a, b)
                row = acc.get(key)
                if row is None:
                    row = acc[key] = [0, 0, 0, 0, 0.0, 0.0, 0, 0]
                row[q - 1] += 1
                row[4] += gold
                row[5] += tone
                row[6] += ment
                row[7] += 1
    return acc, bad


def process(args):
    path, out = args
    day = os.path.basename(path)[:8]
    dest = os.path.join(out, day + ".npz")
    if os.path.exists(dest):
        return day, 0, 0
    acc, bad = parse_day(path)
    keys = list(acc.keys())
    a = np.array([k[0].decode("ascii", "replace") for k in keys], dtype="U3")
    b = np.array([k[1].decode("ascii", "replace") for k in keys], dtype="U3")
    vals = np.array([acc[k] for k in keys], dtype=np.float64).reshape(len(keys), 8)
    np.savez_compressed(dest + ".tmp.npz", a=a, b=b, v=vals)
    os.replace(dest + ".tmp.npz", dest)
    return day, len(keys), bad


def combine(dest):
    days, A, B, V = [], [], [], []
    epoch = np.datetime64("1970-01-01")
    for f in sorted(glob.glob(os.path.join(dest, "agg", "*.npz"))):
        d = os.path.basename(f)[:8]
        z = np.load(f)
        n = len(z["a"])
        if n == 0:
            continue
        day = (np.datetime64(f"{d[:4]}-{d[4:6]}-{d[6:8]}") - epoch).astype(np.int32)
        days.append(np.full(n, day, dtype=np.int32))
        A.append(z["a"]); B.append(z["b"]); V.append(z["v"])
    np.savez_compressed(os.path.join(dest, "agg_all.npz"), day=np.concatenate(days), a=np.concatenate(A), b=np.concatenate(B), v=np.concatenate(V))
    print(f"combined {len(days)} days, {sum(len(x) for x in A)} directed-pair rows")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("dest", help="directory containing events/")
    ap.add_argument("--workers", type=int, default=16)
    ap.add_argument("--combine", action="store_true")
    ap.add_argument("--limit", type=int, default=0)
    args = ap.parse_args()
    out = os.path.join(args.dest, "agg")
    os.makedirs(out, exist_ok=True)
    files = sorted(glob.glob(os.path.join(args.dest, "events", "*.export.CSV.zip")))
    if args.limit:
        files = files[: args.limit]
    todo = [(f, out) for f in files]
    bad_total = 0
    with Pool(args.workers) as pool:
        for i, (day, n, bad) in enumerate(pool.imap_unordered(process, todo, chunksize=2)):
            bad_total += bad
            if i % 200 == 0:
                print(f"{i}/{len(todo)} {day} pairs={n}", flush=True)
    print(f"done; malformed lines skipped: {bad_total}")
    if args.combine:
        combine(args.dest)
