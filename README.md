# Verse Clock

A large, landscape clock for an Android tablet that shows a Bible verse matching the time:
at **3:16** you see a chapter 3, verse 16. It works entirely offline, with no Wi-Fi, accounts,
or network calls.

- **Old Testament:** *Updated Brenton English Septuagint* (public domain, from eBible.org,
  module `englxxup`). Chapter and verse numbers are Brenton's own, so the **Psalms use Septuagint
  numbering, as in the Coptic Orthodox Agpeya** (Psalm 22 is "The Lord tends me as a shepherd";
  Psalm 50 is "Have mercy upon me, O God"; Psalm 151 is included).
- **New Testament:** *NKJV*, read from a file you supply. The NKJV is copyrighted, so it is
  **never stored in this repository**. See [The NKJV file](#the-nkjv-file). Until it's loaded,
  the clock uses the built-in **King James Version**. The **World English Bible** is also
  built in. Both are public domain, from eBible.org.
- The text is shown exactly as it appears in the data files. The clock face shows only the time,
  the book name and the verse. Translation names and credits are in Settings.

## Looks

Tap anywhere on the clock to open Settings. Every choice shows a live preview of the clock.

- **10 styles.** Large and readable across the room: Classic, Side by side, Elegant, Verse first,
  Icon (Coptic cross and a framed border), Bold, and Clock & date. Small and quiet: Simple (a
  bold "Romans 8:28" over a small italic verse), Corner (verse centered, time in the
  bottom-right), and Caption (verse above a "Romans 5:05" line).
- **10 daytime colors:** Parchment, Paper, Gold leaf, Sage, Sky, Blush, Dawn, Mint, and two
  scenes, Mountains and Sunset.
- **9 evening colors:** Ember, Night, Midnight, Dusk, Forest, Sanctuary, Slate, and two scenes,
  Starry night and Candlelight. The clock switches to the evening color automatically (7 PM to
  7 AM by default).
- The scenes are simple drawings in `web/img/`, made by `tools/make_scenes.py`. They're not
  photos, so they stay small and work offline.

When a verse matches the time, the book name sits above the time, so the time itself reads as
the reference ("1 TIMOTHY 3:16"). Fonts are bundled, so every look works offline.

## How it picks a verse

- Every minute it looks for verses whose **chapter = hour** and **verse = minute**, in every book
  it has, and picks one. The pick is fixed for that minute of that day, so it doesn't flicker
  when the tablet wakes, but a different verse comes up tomorrow.
- It prefers verses that read well on their own: prayer, comfort, promises and praise, from
  books such as the Psalms, Proverbs, Isaiah, the Gospels and the Epistles. Measurements,
  genealogies, battles, very short fragments (a Psalm title on its own) and very long lists are
  used only when a minute has nothing better.
- When nothing matches, it shows one of your **favorites**, with its reference under the verse.
  This happens at the top of every hour (there is no verse 0).
- It uses **every book of the Coptic Orthodox Bible**. That's all 27 New Testament books and the
  full Old Testament, including Tobit, Judith, Esther with the Greek additions, Wisdom, Sirach,
  Baruch, the Epistle of Jeremiah, Daniel with the Song of the Three Holy Children, Susanna, Bel
  and the Dragon, 1 and 2 Maccabees, and Psalm 151. Brenton also has 1 Esdras, the Prayer of
  Manasseh, and 3 and 4 Maccabees. Those aren't in the Coptic Orthodox canon, so they're off by
  default, and you can turn them on in Settings.

## Repository layout

```
web/                 The clock itself (HTML/CSS/JS). Used by both the prototype and the app.
  data/brenton-ot.js   Septuagint text, generated from eBible.org (public domain)
  data/kjv-nt.js, web-nt.js   KJV and WEB New Testaments (public domain)
  fonts/               Bundled fonts (SIL Open Font License)
  data/nkjv-nt.js      Your NKJV (optional, git-ignored, never committed)
android/             A small Android app that shows web/ full screen and keeps the screen on
tools/               build_brenton.py, build_ebible_nt.py (regenerate data), build_standalone.py (one-file HTML)
tests/               node tests/core.test.js
```

## 1. Try the prototype (single HTML file)

`dist/verse-clock.html` is the whole clock in one 6 MB file: Septuagint, KJV, WEB and fonts included,
no internet needed.

- **Get it:** run `python3 tools/build_standalone.py`, or download the `verse-clock-html`
  artifact from this repository's **Actions** tab (every push builds it).
- **On your PC:** open it in Chrome. Press F12, then use the device toolbar to preview a
  landscape tablet size.
- **On a tablet:** copy it over USB (to `Download/`) and open it in Chrome. Tap anywhere to
  open Settings. In Settings, "Full screen" also keeps the screen awake while
  the page is open, in browsers that support that.

**Adding the NKJV to the prototype:** open Settings, choose **Load NKJV file…**, and pick your
file. Then choose **Save a copy of this clock with NKJV built in**. That downloads
`verse-clock-with-nkjv.html`, a single file you can copy to the tablet. Keep it private.

## The NKJV file

Verse Clock reads the most common Bible file layouts and keeps only the New Testament. A file
with the whole Bible is fine: its Old Testament is skipped, because the Septuagint is used for
the Old Testament.

| Layout | Example |
|---|---|
| One verse per line | `John 3:16 For God so loved…`, `JHN 3:16<TAB>…`, `[Jn 3:16] …` |
| CSV / TSV | `Book,Chapter,Verse,Text` with a header, or `id,b,c,v,t` (book numbers 40–66) |
| JSON | `[{"book_name":"John","chapter":3,"verse":16,"text":"…"}]`, `{"John":{"3":{"16":"…"}}}`, books with `chapters: [["v1","v2"],…]` |
| XML | Zefania (`<BIBLEBOOK><CHAPTER><VERS>`), OSIS (`<verse osisID="John.3.16">`), `<book><chapter><verse number>` |
| USFM | `\id JHN`, `\c 3`, `\v 16 …` |
| Headings | a line `John 3` followed by lines `16 For God so loved…` |

After loading, Settings shows how many books and verses were found. A complete New Testament
has 27 books and about 7,950 verses. If your file isn't recognized, the message names the
book labels it couldn't match.

**Quickest, if your file is Zefania XML** (`<BIBLEBOOK><CHAPTER><VERS>`): put it in `private/`
(git-ignored), then run:

```bash
python3 tools/build_nkjv.py private/NKJV.xml
```

That writes `web/data/nkjv-nt.js`, which the next app build and
`python3 tools/build_standalone.py --with-nkjv` include automatically.

There are three ways to get the NKJV onto the tablet. Pick one.

1. **Built into the app (recommended for a dedicated clock tablet):** in Chrome on your PC, open
   `web/index.html` or `dist/verse-clock.html`, load the NKJV file in Settings, then choose
   **Save nkjv-nt.js (for the app build)**. Put the downloaded file at `web/data/nkjv-nt.js`
   and build the app (step 2). The build log says
   `NKJV New Testament … WILL be bundled`. This file is git-ignored.
2. **Loaded inside the app:** copy the NKJV file to the tablet. In the app, tap the screen,
   choose **Load NKJV file…**, and pick it. The app keeps it, but uninstalling the app or
   clearing its data removes it.
3. **Prototype only:** the "Save a copy of this clock with NKJV built in" button (step 1).

## 2. Build the Android app

**Easiest: Android Studio on your PC** (free; it includes Java and the Android SDK).

1. Install Android Studio. Choose **Open** and select this repository's `android/` folder.
   Let it finish "Gradle sync".
2. (Optional) Put your `nkjv-nt.js` in `web/data/` first, so the NKJV is built in.
3. Choose **Build ▸ Build App Bundle(s) / APK(s) ▸ Build APK(s)**. The result is
   `android/app/build/outputs/apk/debug/app-debug.apk`.

Command line instead, with JDK 17+ and an Android SDK installed:

```bash
cd android
./gradlew assembleDebug
```

On Windows, use `gradlew.bat assembleDebug`.

**From GitHub:** every push builds `app-debug.apk` under **Actions ▸ latest run ▸ Artifacts ▸
verse-clock-apk**. That build has no NKJV, so use option 2 in [The NKJV file](#the-nkjv-file)
to add it on the tablet.

> Android only accepts an update signed with the same key as the installed app. Android Studio
> on your PC always uses the same key, but each GitHub build uses a new one. Switching between
> them means uninstalling first, which also removes NKJV text loaded inside the app. Pick one
> source and stick with it. Android Studio on your PC is simplest.

### What the app does

- Shows the clock full screen, locked to landscape, and **keeps the screen on while it is open**.
- Leaves screen brightness to Android. Turn on **Adaptive brightness** (Settings ▸ Display) so
  the screen follows the room light. It learns from the brightness slider, so a nudge up in a
  bright room or down in the dark is remembered.
- Can be chosen as the tablet's **Home app**, so the clock opens on its own after a restart.
- Has **no internet permission**, so it cannot go online, and it refuses to load anything outside
  its own files.
- Back must be pressed twice to close the clock, so a stray tap doesn't close it.

## 3. Install it on the tablet

**Option A: USB with adb (best for repeat installs)**

1. On the tablet, open **Settings ▸ About tablet** and tap **Build number** 7 times to enable
   Developer options.
2. In **Settings ▸ System ▸ Developer options**, turn on **USB debugging**.
3. Connect the tablet to your PC by USB. When the tablet asks *Allow USB debugging?*, tap
   **Allow**.
4. With Android Studio, select the tablet in the device menu and press ▶ Run.

   Or, with the `adb` tool (it's in Android Studio's SDK `platform-tools` folder), run:

   ```bash
   adb install -r app-debug.apk
   ```

**Option B: copy the file over USB.** Copy `app-debug.apk` to the tablet's `Download` folder.
Open it in the Files app and allow "Install unknown apps" for Files when asked.

### Setting up the tablet

- **Screen lock:** set it to *None* or *Swipe*, so the clock comes back up without a PIN after
  a restart.
- **Keep it plugged in.** The app keeps the screen on, which uses battery.
- **Accurate time:** Android sets its clock from the network. With no Wi-Fi it keeps time on
  its own but can drift slowly. Connect Wi-Fi now and then, or check the time every few months
  in **Settings ▸ System ▸ Date & time**. Daylight-saving changes still happen on their own.
- **Optional, to stop the app being closed by accident:** **Settings ▸ Security ▸ App pinning**
  (sometimes called "Screen pinning") locks the tablet to the clock until the pin is removed.
- **Always on:** in **Settings ▸ Apps ▸ Default apps ▸ Home app**, choose **Verse Clock**. The
  clock then opens after a restart and whenever Home is pressed. To reach Android's settings,
  swipe down from the top edge and tap the gear. Choosing the previous launcher there undoes it.
  For the screen to stay on even outside the app, turn on **Developer options ▸ Stay awake**
  (while charging).

## Settings (tap anywhere on the clock)

- 12- or 24-hour clock. In 24-hour mode, hours 13–23 match chapters 13–23, and midnight
  (0:xx) shows a favorite.
- Text size.
- **Try a time**, to preview any minute. It returns to the real time after about a minute.
- Style, daytime color, and evening color, each with live previews. You can also set the evening
  hours or turn the automatic switch off.
- Show AM/PM (off by default).
- New Testament translation: NKJV (once loaded), KJV, or WEB.
- Optional books outside the Coptic canon.
- **Favorites**, one per line, for example `Psalm 22:1`, `Numbers 6:24-26`, or `John 3:16`.
  Psalms use Septuagint numbering. "Nehemiah 8:10" works even though Brenton combines Ezra
  and Nehemiah. New Testament favorites appear once the NKJV is loaded.
- Load, remove, or export the NKJV.

Settings are stored on the device. The panel closes itself after 3 minutes untouched, and Back
closes it in the app.

## Development

```bash
node tests/core.test.js
```

Runs the verse matching, favorites, book names, and every NKJV file layout. The tests use
placeholder text, not real NKJV.

```bash
python3 tools/build_standalone.py
```

Builds `dist/verse-clock.html`.

To refresh the Septuagint data from eBible.org, download and unzip
`https://ebible.org/Scriptures/englxxup_vpl.zip`, then run:

```bash
python3 tools/build_brenton.py englxxup_vpl.txt
```

For local development, open `web/index.html` directly in Chrome. No server is needed.

## Licenses

The code is MIT licensed (see `LICENSE`). The Updated Brenton English Septuagint is public
domain; Adam Boyd dedicated the 2020 spelling and formatting updates under CC0. The KJV
(eBible `eng-kjv2006`) and the World English Bible (`engwebp`) are public domain. The fonts
are under the SIL Open Font License (`web/fonts/OFL-*.txt`).

NKJV: Scripture taken from the New King James Version®. Copyright © 1982 by Thomas Nelson.
Used by permission. All rights reserved. The NKJV text is not part of this project. Use your
own copy, for personal use.
