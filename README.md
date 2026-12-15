# Verse Clock

A large, landscape clock for Android tablets that shows a Bible verse matching the time: at
**3:16** you see a chapter 3, verse 16. It works entirely offline, with no accounts and no
internet permission.

- **Old Testament:** *Updated Brenton English Septuagint*, with Septuagint Psalm numbering as in
  the Coptic Orthodox Agpeya (Psalm 22 is "The Lord tends me as a shepherd"; Psalm 151 is
  included).
- **New Testament:** *King James Version* or *World English Bible*, built in. The NKJV can be
  added from your own file ([optional](docs/nkjv.md)).
- **10 styles and 19 color themes**, with live previews. Tap the time for Settings, tap the verse to
  read the verses around it, and hold the verse to keep it as a favorite.

## Install

1. Download `app-debug.apk` from **Actions ▸ latest run ▸ Artifacts ▸ verse-clock-apk**, or
   [build it yourself](#build-it-yourself).
2. On the tablet, enable **Developer options** (tap **Settings ▸ About tablet ▸ Build number**
   7 times), then turn on **USB debugging** and connect it to your PC.
3. Install it:

   ```bash
   adb install -r app-debug.apk
   ```

   Without adb: copy the APK to the tablet's `Download` folder and open it in Files.

The app opens full screen, locked to landscape, and keeps the screen on while it's open. Back
must be pressed twice to close it.

> Android only accepts an update signed with the same key as the installed app. Your own builds
> always use the same key; each GitHub build uses a new one, so switching means uninstalling
> first.

## How it picks a verse

- Each minute it finds every verse whose **chapter = hour** and **verse = minute**.
- It prefers verses that read well on their own: prayer, comfort, promises and praise, from books
  such as Psalms, Proverbs, Isaiah, the Gospels and the Epistles. Measurements, genealogies,
  battles, fragments and long lists are used only when nothing better matches.
- The pick is fixed for that minute of that day, so it doesn't change when the tablet wakes,
  but a different verse comes up tomorrow.
- When nothing matches (such as on the hour), it shows one of your **favorites**.
- It uses every book of the Coptic Orthodox Bible, including Tobit, Judith, Wisdom, Sirach,
  Baruch, 1 and 2 Maccabees and the Greek additions to Esther and Daniel. 1 Esdras, the Prayer
  of Manasseh and 3 and 4 Maccabees can be turned on in Settings.

## Settings

- Style, daytime color and evening color, with live previews. In the Android app the evening color
  follows the room: it switches on when the tablet's light sensor sees a dim room, and the clock
  hours (7 PM to 7 AM by default) are used when there is no sensor or the option is off.
- 12- or 24-hour clock, AM/PM, text size, and **Try a time** to preview any minute.
- New Testament translation: KJV, WEB, or NKJV once added.
- Favorites: see, read, add and remove saved verses (`Psalm 22:1`, `Numbers 6:24-26`). Psalms use Septuagint numbering.

Settings are stored on the device.

## Optional

- **[Add the NKJV](docs/nkjv.md)** from your own copy. It is never stored in this repository.
- **[Special days](docs/special-days.md):** a greeting and a chosen verse on birthdays and other dates,
  from a private file that is never committed.
- **[Music](docs/music.md):** a play button for your own recordings, shuffled.
- **[Update over Wi-Fi](docs/updating-over-wifi.md):** install new versions without a cable.
- **[Run it on a dedicated tablet](docs/dedicated-tablet.md):** open the clock after a restart,
  keep the screen on, no lock screen, adaptive brightness, removing preinstalled apps.
- **Device notes:** [Lenovo Tab M8 (4th Gen)](docs/devices/lenovo-tab-m8.md).
- **Single-file version:** `python3 tools/build_standalone.py` makes `dist/verse-clock.html`,
  the whole clock in one file for any browser (also a build artifact, `verse-clock-html`).

## Build it yourself

With **Android Studio**: open the `android/` folder and choose **Build ▸ Build APK(s)**.

Or with JDK 17+ and the Android SDK:

```bash
cd android
./gradlew assembleDebug        # Windows: gradlew.bat assembleDebug
```

The APK is `android/app/build/outputs/apk/debug/app-debug.apk`. If `web/data/nkjv-nt.js`
exists, it is bundled in.

## Project layout

```
web/       The clock (HTML, CSS, JS), shown by the app and the single-file version
  data/    Septuagint, KJV and WEB text (public domain); nkjv-nt.js is git-ignored
android/   Small Android app that shows web/ full screen
tools/     Data builders and the single-file builder
tests/     node tests/core.test.js
docs/      Optional features and device notes
```

## Development

```bash
node tests/core.test.js
```

Tests verse matching, scoring, favorites and every NKJV file layout, using placeholder text.
Open `web/index.html` in Chrome to work on the page; no server is needed. To refresh the
Septuagint, unzip `https://ebible.org/Scriptures/englxxup_vpl.zip` and run
`python3 tools/build_brenton.py englxxup_vpl.txt`.

## Licenses

Code: MIT (see `LICENSE`). The Updated Brenton English Septuagint is public domain (2020
updates by Adam Boyd, CC0). The KJV (eBible `eng-kjv2006`) and World English Bible (`engwebp`)
are public domain, from eBible.org. Fonts: SIL Open Font License (`web/fonts/OFL-*.txt`).

The NKJV text is not part of this project.
