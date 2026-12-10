#!/usr/bin/env python3
"""Builds the next Gemini research prompt from data/gemini/prompt-template.md, the reader configuration and the saved state.

The period starts the day after `lastCheckedDate` (or `--days` before today if nothing has been checked yet) and ends yesterday,
at most `chunkDays` long, because narrow windows give more complete and more accurate answers. The prompt is written to
data/gemini/prompts/<from>_<to>.md and printed. State is not changed here: it moves forward only when a run is registered.

Usage: make_prompt.py [--root REPO] [--today YYYY-MM-DD] [--days N]
"""
import argparse, datetime, json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))


def build(root, today, days=None):
    state = json.load(open(os.path.join(root, "data/gemini/state.json"), encoding="utf-8"))
    cfg = json.load(open(os.path.join(root, "research/reader/reader.json"), encoding="utf-8"))
    template = open(os.path.join(root, "data/gemini/prompt-template.md"), encoding="utf-8").read()
    chunk = days or state.get("chunkDays", 7)
    yesterday = today - datetime.timedelta(days=1)
    if state.get("lastCheckedDate"):
        start = datetime.date.fromisoformat(state["lastCheckedDate"]) + datetime.timedelta(days=1)
    else:
        start = yesterday - datetime.timedelta(days=chunk - 1)
    end = min(yesterday, start + datetime.timedelta(days=chunk - 1))
    if start > end:
        return None
    names = cfg["countries"]
    countries = "; ".join(f"{c} = {n}" for c, n in names.items())
    pairs = "\n".join(f"- {a} ({names[a]}) and {b} ({names[b]})" for a, b in cfg["dyads"])
    text = (template.replace("{FROM}", start.isoformat()).replace("{TO}", end.isoformat()).replace("{COUNTRIES}", countries)
            .replace("{PAIRS}", pairs).replace("{PER_PAIR}", str(state.get("perPair", 3))))
    return start, end, text


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=ROOT)
    ap.add_argument("--today", default=None)
    ap.add_argument("--days", type=int, default=None)
    a = ap.parse_args()
    today = datetime.date.fromisoformat(a.today) if a.today else datetime.datetime.now(datetime.timezone.utc).date()
    r = build(a.root, today, a.days)
    if r is None:
        print("Nothing to ask: the last checked date is already yesterday.")
        return
    start, end, text = r
    out = os.path.join(a.root, "data/gemini/prompts", f"{start}_{end}.md")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    open(out, "w", encoding="utf-8", newline="\n").write(text)
    print(f"# period {start} to {end}; saved to {os.path.relpath(out, a.root)}\n# Paste everything below this line into Gemini.\n")
    print(text)


if __name__ == "__main__":
    main()
