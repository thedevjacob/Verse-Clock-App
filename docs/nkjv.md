# Adding the NKJV (optional)

Verse Clock works without this. Out of the box the New Testament is the **King James Version**,
and the **World English Bible** is also built in. The NKJV is copyrighted, so it is never stored
in this repository: you supply your own copy, for personal use.

## Supported file layouts

Verse Clock reads the common Bible file layouts and keeps only the New Testament. A whole-Bible
file is fine: its Old Testament is skipped, because the Septuagint is used for the Old Testament.

| Layout | Example |
|---|---|
| One verse per line | `John 3:16 For God so loved…`, `JHN 3:16<TAB>…`, `[Jn 3:16] …` |
| CSV / TSV | `Book,Chapter,Verse,Text` with a header, or `id,b,c,v,t` (book numbers 40–66) |
| JSON | `[{"book_name":"John","chapter":3,"verse":16,"text":"…"}]`, `{"John":{"3":{"16":"…"}}}`, books with `chapters: [["v1","v2"],…]` |
| XML | Zefania (`<BIBLEBOOK><CHAPTER><VERS>`), OSIS (`<verse osisID="John.3.16">`), `<book><chapter><verse number>` |
| USFM | `\id JHN`, `\c 3`, `\v 16 …` |
| Headings | a line `John 3` followed by lines `16 For God so loved…` |

After loading, Settings shows how many books and verses were found. A complete New Testament
has 27 books and about 7,950 verses. If a file isn't recognized, the message names the book
labels it couldn't match.

## Three ways to use it

1. **Built into the app** (best for a dedicated clock tablet).
   - Zefania XML: put the file in `private/` (git-ignored) and run
     `python3 tools/build_nkjv.py private/NKJV.xml`.
   - Any other layout: open `web/index.html` in Chrome, load the file in Settings, and choose
     **Save nkjv-nt.js for the app build**. Put the result at `web/data/nkjv-nt.js`.

   Then [build the app](../README.md#build-it-yourself). The build log says
   `NKJV New Testament … WILL be bundled`.
2. **Loaded inside the app:** copy the file to the tablet, tap the clock, choose
   **Load NKJV file…** and pick it. Uninstalling the app or clearing its data removes it.
3. **Single-file version:** with `web/data/nkjv-nt.js` in place, run
   `python3 tools/build_standalone.py --with-nkjv`. Or open `dist/verse-clock.html`, load the file
   in Settings, and choose **Save this clock with NKJV built in**. Keep that copy private.

`web/data/nkjv-nt.js`, `private/` and any `*NKJV*` file are git-ignored. Keep it that way.
