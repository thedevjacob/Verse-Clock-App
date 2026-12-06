#!/usr/bin/env python3
"""Turn your own NKJV file into web/data/nkjv-nt.js, so the app and prototype include it.

Usage:
    python3 tools/build_nkjv.py private/NKJV.xml

Reads Zefania XML (<BIBLEBOOK bnumber=".."><CHAPTER cnumber=".."><VERS vnumber="..">).
For other layouts, load the file in the clock's Settings and use "Save nkjv-nt.js".
Both the input and web/data/nkjv-nt.js are git-ignored: the NKJV is copyrighted,
so never commit or publish them.
"""
import json
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

NT = "MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV".split()


def main(src: str) -> None:
    root = ET.parse(src).getroot()
    books, count = {}, 0
    for book in root.iter("BIBLEBOOK"):
        n = int(book.get("bnumber"))
        if not 40 <= n <= 66:
            continue
        chapters = {}
        for ch in book.iter("CHAPTER"):
            verses = {}
            for v in ch.iter("VERS"):
                text = re.sub(r"\s+", " ", "".join(v.itertext())).strip()
                if text:
                    verses[int(v.get("vnumber"))] = text
            chapters[int(ch.get("cnumber"))] = verses
        books[NT[n - 40]] = [
            [chapters.get(c, {}).get(v) for v in range(1, max(chapters.get(c, {0: 0}), default=0) + 1)]
            for c in range(1, max(chapters) + 1)
        ]
        count += sum(len(v) for v in chapters.values())
    missing = [b for b in NT if b not in books]
    if missing:
        raise SystemExit(f"Missing New Testament books: {missing}")
    payload = {"name": Path(src).name, "verseCount": count, "books": books}
    out = Path(__file__).resolve().parent.parent / "web" / "data" / "nkjv-nt.js"
    out.write_text(
        "// NKJV New Testament for Verse Clock. Personal use only; do not publish or commit this file.\n"
        "window.NKJV_DATA = " + json.dumps(payload, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/") + ";\n",
        encoding="utf-8")
    print(f"Wrote {out}: {len(books)} books, {count} verses")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    main(sys.argv[1])
