#!/usr/bin/env python3
"""Put your own recordings into the app's music player.

Usage:
    python3 tools/build_hymns.py            (reads private/hymns/)
    python3 tools/build_hymns.py FOLDER

Organise the folder however you like, for example hymns/ and songs/ with a
folder per season or singer. Every audio file is copied to web/data/hymns/ and
listed in web/data/hymns.js; both are git-ignored. Then rebuild the app.
"""
import json
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
AUDIO = {".mp3", ".m4a", ".aac", ".ogg", ".opus", ".wav", ".flac"}


def main() -> None:
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "private" / "hymns"
    out = ROOT / "web" / "data" / "hymns"
    listing = ROOT / "web" / "data" / "hymns.js"
    files = sorted(p for p in src.rglob("*") if p.suffix.lower() in AUDIO) if src.is_dir() else []
    if out.exists():
        shutil.rmtree(out)
    if not files:
        listing.unlink(missing_ok=True)
        print(f"No audio files in {src}; the player is left out.")
        return
    tracks = []
    for n, f in enumerate(files, 1):
        # A plain numbered name keeps any title safe to load from the app's assets.
        name = f"{n:04d}{f.suffix.lower()}"
        out.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(f, out / name)
        folder = f.parent.relative_to(src).as_posix()
        tracks.append({"file": "data/hymns/" + name, "title": re.sub(r"^\d+[ ._-]+", "", f.stem.replace("_", " ")),
                       "folder": "" if folder == "." else folder})
    listing.write_text("window.HYMNS = " + json.dumps(tracks, ensure_ascii=False, indent=1) + ";\n",
                       encoding="utf-8", newline="\n")
    size = sum(f.stat().st_size for f in files) / 1e6
    print(f"{len(tracks)} tracks, {size:.0f} MB, listed in {listing}")


if __name__ == "__main__":
    main()
