# Music

A small play button can sit in the bottom-left corner and play your own
recordings, shuffled. While it plays there are three buttons: **pause**, **back**
(start the track over; tap again near the start for the one before) and
**next**. Left alone for a few seconds they slide away to a small **>**; tap it
to bring them back. **Settings ▸ Songs** chooses whether they stack up the side or sit
in a row along the bottom; **Auto** picks what fits the screen.

The **Songs** tab lists every recording by album. Tap a name to hear it, and use
the switches to leave out a song or a whole album. Albums come from the folder
names: `songs/Choir Name - Album Name/` or `hymns/Choir Name - Album Name/`.

No recordings come with this project. Use ones you own or are allowed to copy.

1. Put audio files (MP3, M4A, AAC, OGG, Opus, WAV or FLAC) in `private/hymns/`,
   in any folders you like, for example:

   ```
   private/hymns/hymns/Great Lent/...
   private/hymns/songs/Singer - Album/...
   ```

2. Run `python3 tools/build_hymns.py`, then rebuild the app.

The file name (without its extension, and without a leading track number) is
the title shown. `private/`,
`web/data/hymns/` and `web/data/hymns.js` are git-ignored, so recordings are
never committed. Without any, the button does not appear.
