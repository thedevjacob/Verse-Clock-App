#!/usr/bin/env python3
"""Inline web/ into one self-contained HTML file you can copy to a tablet.

Usage:
    python3 tools/build_standalone.py               -> dist/verse-clock.html (Septuagint only)
    python3 tools/build_standalone.py --with-nkjv   -> also embeds web/data/nkjv-nt.js if present
                                                       (dist/verse-clock-with-nkjv.html; keep it private)

No Python? Open dist/verse-clock.html in Chrome on your PC, load the NKJV file in
Settings, and use "Save a copy of this clock with NKJV built in".
"""
import base64
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WEB = ROOT / "web"


def script_tag(body: str, role: str) -> str:
    body = body.replace("</script", "<\\/script")
    return f'<script data-role="{role}">\n{body}\n</script>'


def main() -> None:
    with_nkjv = "--with-nkjv" in sys.argv
    html = (WEB / "index.html").read_text(encoding="utf-8")

    def font_data(m: re.Match) -> str:
        data = base64.b64encode((WEB / "fonts" / m.group(1)).read_bytes()).decode()
        return f'url("data:font/woff2;base64,{data}")'

    for sheet in ["css/fonts.css", "css/clock.css"]:
        css = (WEB / sheet).read_text(encoding="utf-8")
        css = re.sub(r'url\("\.\./fonts/([^"]+)"\)', font_data, css)
        css = re.sub(r'url\("\.\./img/([^"]+)"\)', lambda m: 'url("data:image/svg+xml;base64,'
                     + base64.b64encode((WEB / "img" / m.group(1)).read_bytes()).decode() + '")', css)
        html = html.replace(f'<link rel="stylesheet" href="{sheet}">', f"<style>\n{css}\n</style>")

    nkjv_file = WEB / "data/nkjv-nt.js"
    nkjv_tag = ""
    if with_nkjv:
        if not nkjv_file.exists():
            raise SystemExit("--with-nkjv given but web/data/nkjv-nt.js does not exist")
        nkjv_tag = script_tag(nkjv_file.read_text(encoding="utf-8"), "nkjv").replace("<script ", "<script data-nkjv ", 1)
    html = html.replace('<script src="data/nkjv-nt.js" onerror="this.remove()"></script>', nkjv_tag)

    # Special days are private; they travel only with the private (NKJV) build.
    days_tag = '<script src="data/special-days.js" onerror="this.remove()"></script>'
    days_file = WEB / "data/special-days.js"
    html = html.replace(days_tag, script_tag(days_file.read_text(encoding="utf-8"), "days")
                        if with_nkjv and days_file.exists() else "")

    # Recordings are separate files, so the single-file clock has no music.
    html = html.replace('<script src="data/hymns.js" onerror="this.remove()"></script>', "")

    for src, role in [("data/brenton-ot.js", "data"), ("data/kjv-nt.js", "data"), ("data/web-nt.js", "data"),
                      ("js/core.js", "core"), ("js/looks.js", "looks"), ("js/music.js", "music"), ("js/app.js", "app")]:
        tag = f'<script src="{src}"></script>'
        if tag not in html:
            raise SystemExit(f"{tag} not found in index.html")
        html = html.replace(tag, script_tag((WEB / src).read_text(encoding="utf-8"), role))

    html = html.replace('<html lang="en">', '<html lang="en" data-standalone="1">', 1)
    if re.search(r'<script src=|<link rel="stylesheet"', html):
        raise SystemExit("An external reference was left in the page")

    out = ROOT / "dist" / ("verse-clock-with-nkjv.html" if with_nkjv else "verse-clock.html")
    out.parent.mkdir(exist_ok=True)
    out.write_text(html, encoding="utf-8")
    print(f"Wrote {out} ({out.stat().st_size / 1e6:.1f} MB)")


if __name__ == "__main__":
    main()
