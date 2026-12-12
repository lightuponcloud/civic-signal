"""Generates the page background: a fractal tree drawn as thin sage lines, written to site/img/tree.svg.

The tree is grown by recursive branching (each branch splits into two, sometimes three, shorter and thinner branches that lean slightly
toward the light), with a fixed seed so the same command always gives the same picture. Run from the repository root:

    python tools/make_tree.py            # writes site/img/tree.svg
    python tools/make_tree.py --seed 11  # another tree

The site uses the file as a fixed, very faint background (see site/css/styles.css). No data is shown with it.
"""
import argparse
import math
import random
from pathlib import Path

W, H = 1600, 1000
SAGE = "#B8DCB6"


def grow(seed: int, max_depth: int = 10):
    rnd = random.Random(seed)
    segments: dict[int, list[str]] = {}
    tips: list[tuple[float, float, int]] = []
    up = -math.pi / 2

    def branch(x, y, ang, length, depth):
        ang += (up - ang) * 0.10                     # lean a little toward the light
        bend = rnd.uniform(-0.16, 0.16)
        ex, ey = x + math.cos(ang + bend) * length, y + math.sin(ang + bend) * length
        cx, cy = x + math.cos(ang) * length * 0.55, y + math.sin(ang) * length * 0.55
        segments.setdefault(depth, []).append(f"M{x:.0f} {y:.0f}Q{cx:.0f} {cy:.0f} {ex:.0f} {ey:.0f}")
        outside = ey < -40 or ex < -80 or ex > W + 80
        if depth >= max_depth or outside or (depth >= 4 and rnd.random() < 0.13):
            tips.append((ex, ey, depth))
            return
        n = 3 if rnd.random() < 0.2 else 2
        spread = rnd.uniform(0.34, 0.58)
        for i in range(n):
            t = (i / (n - 1) - 0.5) if n > 1 else 0.0
            branch(ex, ey, ang + bend + t * 2 * spread + rnd.uniform(-0.1, 0.1), length * rnd.uniform(0.70, 0.82), depth + 1)

    branch(W * 0.5, H + 12, up, 205, 0)
    return segments, tips


def svg(seed: int) -> str:
    segments, tips = grow(seed)
    parts = []
    for depth in sorted(segments):
        width = max(0.7, 7.5 * 0.74 ** depth)
        opacity = max(0.08, 0.20 - depth * 0.012)
        parts.append(f'<path stroke-width="{width:.2f}" stroke-opacity="{opacity:.2f}" d="{"".join(segments[depth])}"/>')
    leaves = "".join(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="2.1"/>' for x, y, d in tips if d >= 6)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">'
            f'<g fill="none" stroke="{SAGE}" stroke-linecap="round" stroke-linejoin="round">{"".join(parts)}</g>'
            f'<g fill="{SAGE}" fill-opacity=".16">{leaves}</g></svg>\n')


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--out", default="site/img/tree.svg")
    a = ap.parse_args()
    Path(a.out).write_text(svg(a.seed), encoding="utf-8")
    print(f"wrote {a.out} ({Path(a.out).stat().st_size} bytes)")
