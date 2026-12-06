#!/usr/bin/env python3
"""Generate the scene backgrounds in web/img/ (simple SVG drawings, no photos)."""
import random
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "web" / "img"


def ridge(y, amp, seed, w=1600, h=1000, step=100):
    """A smooth mountain ridge path closed to the bottom."""
    rnd = random.Random(seed)
    pts = [(x, y + rnd.uniform(-amp, amp)) for x in range(0, w + step, step)]
    d = f"M0 {h} L{pts[0][0]} {pts[0][1]:.0f}"
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        mx = (x0 + x1) / 2
        d += f" C{mx:.0f} {y0:.0f} {mx:.0f} {y1:.0f} {x1} {y1:.0f}"
    return d + f" L{w} {h} Z"


def mountains():
    layers = [(560, 70, 1, "#a9bccf", .9), (640, 60, 2, "#8ea6bf", .92), (720, 55, 3, "#7390ad", .95),
              (800, 45, 4, "#5b7896", 1), (880, 35, 5, "#47627e", 1)]
    paths = "".join(f'<path d="{ridge(y, a, s)}" fill="{c}" opacity="{o}"/>' for y, a, s, c, o in layers)
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMax slice">'
            '<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9eff5"/>'
            '<stop offset=".55" stop-color="#d3dfea"/><stop offset="1" stop-color="#c3d3e2"/></linearGradient>'
            '<linearGradient id="mist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9eff5" stop-opacity="0"/>'
            '<stop offset="1" stop-color="#e9eff5" stop-opacity=".55"/></linearGradient></defs>'
            f'<rect width="1600" height="1000" fill="url(#sky)"/>{paths}'
            '<rect y="600" width="1600" height="400" fill="url(#mist)" opacity=".35"/></svg>')


def starry():
    rnd = random.Random(7)
    stars = "".join(
        f'<circle cx="{rnd.uniform(0, 1600):.0f}" cy="{rnd.uniform(0, 700):.0f}" r="{rnd.choice([1, 1, 1.4, 1.8, 2.4])}" '
        f'fill="#fff" opacity="{rnd.uniform(.35, .95):.2f}"/>' for _ in range(260))
    hills = (f'<path d="{ridge(800, 45, 11)}" fill="#141d3a"/>'
             f'<path d="{ridge(880, 35, 12)}" fill="#0b1128"/>')
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMax slice">'
            '<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#060b22"/>'
            '<stop offset=".6" stop-color="#11205a"/><stop offset="1" stop-color="#1e3277"/></linearGradient></defs>'
            f'<rect width="1600" height="1000" fill="url(#sky)"/>{stars}{hills}</svg>')


def candle():
    # A small candle at the bottom-left, where no clock style puts text.
    x = 150  # centre of the candle
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMinYMax slice">'
            '<defs>'
            f'<radialGradient id="glow" cx="{x}" cy="760" r="560" gradientUnits="userSpaceOnUse">'
            '<stop offset="0" stop-color="#f6b25a" stop-opacity=".5"/><stop offset=".35" stop-color="#9a4f1c" stop-opacity=".2"/>'
            '<stop offset="1" stop-color="#0d0805" stop-opacity="0"/></radialGradient>'
            '<linearGradient id="wax" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#cdb79b"/>'
            '<stop offset=".45" stop-color="#f3e6d2"/><stop offset="1" stop-color="#a8916f"/></linearGradient>'
            '<radialGradient id="flame" cx=".5" cy=".7" r=".6"><stop offset="0" stop-color="#fffbe8"/>'
            '<stop offset=".45" stop-color="#ffd36b"/><stop offset="1" stop-color="#f08a24" stop-opacity="0"/></radialGradient>'
            '</defs>'
            '<rect width="1600" height="1000" fill="#0d0805"/><rect width="1600" height="1000" fill="url(#glow)"/>'
            f'<ellipse cx="{x}" cy="1000" rx="110" ry="18" fill="#000" opacity=".5"/>'
            f'<rect x="{x - 52}" y="830" width="104" height="180" rx="10" fill="url(#wax)"/>'
            f'<ellipse cx="{x}" cy="832" rx="52" ry="9" fill="#e9dac2"/>'
            f'<path d="M{x} 826 v-15" stroke="#2a1a0e" stroke-width="4"/>'
            f'<path d="M{x} 744 C{x - 15} 770 {x - 16} 795 {x} 814 C{x + 16} 795 {x + 15} 770 {x} 744 Z" fill="url(#flame)"/>'
            f'<ellipse cx="{x}" cy="797" rx="6" ry="13" fill="#fffef4" opacity=".9"/></svg>')


if __name__ == "__main__":
    for name, svg in [("mountains", mountains()), ("starry", starry()), ("candle", candle())]:
        (OUT / f"{name}.svg").write_text(svg, encoding="utf-8")
        print(name, len(svg))
