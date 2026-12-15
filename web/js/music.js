/* The music button: plays your own recordings (window.HYMNS, from
   tools/build_hymns.py), shuffled. Nothing is shown when there are none. */
(function (root) {
  'use strict';

  var RESTART_AFTER = 3;          // seconds: "back" restarts a track, or goes to the one before
  var IDLE_HIDE_MS = 8000;        // untouched this long, the buttons tuck away
  var TITLE_MS = 6000;            // how long a new track's name stays up

  /** A shuffled order that can be walked forwards and back without end. */
  function Playlist(count, random) {
    this.count = count;
    this.random = random || Math.random;
    this.order = [];
    this.pos = -1;
  }

  Playlist.prototype.round = function () {
    var a = [], i, j, t;
    for (i = 0; i < this.count; i++) a.push(i);
    for (i = a.length - 1; i > 0; i--) {
      j = Math.floor(this.random() * (i + 1));
      t = a[i]; a[i] = a[j]; a[j] = t;
    }
    // Never the same track twice in a row where two rounds meet.
    if (a.length > 1 && a[0] === this.order[this.order.length - 1]) a.push(a.shift());
    return a;
  };

  Playlist.prototype.next = function () {
    if (!this.count) return -1;
    if (++this.pos >= this.order.length) this.order = this.order.concat(this.round());
    return this.order[this.pos];
  };

  Playlist.prototype.previous = function () {
    if (!this.count) return -1;
    if (this.pos > 0) this.pos--;
    return this.order[this.pos < 0 ? (this.pos = 0, this.order = this.round(), 0) : this.pos];
  };

  /* How a track is remembered when it is switched off; survives rebuilding the list. */
  function trackKey(t) { return (t.folder || '') + '/' + t.title; }

  function start(tracks, doc, off) {
    var $ = function (id) { return doc.getElementById(id); };
    var box = $('music');
    if (!box || !tracks || !tracks.length) return null;
    var audio = new root.Audio();
    var on = [], list = null, current = -1, listener = null;
    var loaded = false, failures = 0, idleTimer = null, titleTimer = null;
    doc.body.classList.add('has-music');

    /* Shuffle only the tracks that are switched on. */
    function choose(offKeys) {
      var skip = {};
      (offKeys || []).forEach(function (k) { skip[k] = true; });
      on = [];
      tracks.forEach(function (t, i) { if (!skip[trackKey(t)]) on.push(i); });
      list = new Playlist(on.length);
      box.hidden = !on.length;
      return skip;
    }
    function nextTrack() { var i = list.next(); return i < 0 ? -1 : on[i]; }
    function changed() { if (listener) listener(); }

    function showTitle() {
      var el = $('music-title'), t = tracks[current];
      if (!t || box.classList.contains('mini')) return;     // tucked away: no name either
      el.textContent = t.title;
      el.classList.add('show');
      clearTimeout(titleTimer);
      titleTimer = setTimeout(function () { el.classList.remove('show'); }, TITLE_MS);
    }

    function play() {
      var p = audio.play();
      if (p && p.catch) p.catch(function () { /* the error event handles a bad file */ });
    }

    function load(index) {
      if (index < 0) return;
      loaded = true;
      current = index;
      audio.src = tracks[index].file;
      play();
      showTitle();
      changed();
    }

    /* Left alone, the three buttons slide away: to a small ">" while music
       plays, or to just the play button while it is stopped. */
    function tuckAway() {
      if (box.classList.contains('playing')) box.classList.add('mini');
      else box.classList.remove('open');
      $('music-title').classList.remove('show');
    }

    function bringOut() {
      box.classList.remove('mini');
      box.classList.add('open');
      clearTimeout(idleTimer);
      idleTimer = setTimeout(tuckAway, IDLE_HIDE_MS);
    }

    function setPlaying(yes) {
      // A new track starting on its own leaves tucked-away buttons alone.
      if (box.classList.contains('playing') === yes) return;
      box.classList.toggle('playing', yes);
      $('music-play').setAttribute('aria-label', yes ? 'Pause' : 'Play music');
      bringOut();
      changed();
    }

    window.verseClockOnPause = function () { audio.pause(); };

    $('music-more').addEventListener('click', function () { bringOut(); showTitle(); });
    box.addEventListener('click', function (ev) {
      // Any use of the buttons keeps them out a little longer.
      if (box.classList.contains('open') && !box.classList.contains('mini') && ev.target.closest('button')) bringOut();
    });

    $('music-play').addEventListener('click', function () {
      if (!loaded) load(nextTrack());
      else if (audio.paused) { play(); showTitle(); }
      else audio.pause();
    });
    $('music-next').addEventListener('click', function () { load(nextTrack()); });
    $('music-back').addEventListener('click', function () {
      if (audio.currentTime > RESTART_AFTER || list.pos <= 0) {
        audio.currentTime = 0;
        play();
        showTitle();
      } else load(on[list.previous()]);
    });

    audio.addEventListener('play', function () { setPlaying(true); });
    audio.addEventListener('pause', function () { if (!audio.ended) setPlaying(false); });
    audio.addEventListener('playing', function () { failures = 0; });
    audio.addEventListener('ended', function () { load(nextTrack()); });
    audio.addEventListener('error', function () {
      // Skip a file that will not play, but stop if none of them will.
      if (++failures < Math.min(on.length, 5)) load(nextTrack());
      else { loaded = false; setPlaying(false); }
    });

    choose(off);

    return {
      /** Switch tracks off (by key); one that is playing and now off is skipped. */
      setOff: function (offKeys) {
        var skip = choose(offKeys);
        if (current >= 0 && skip[trackKey(tracks[current])]) {
          if (on.length && !audio.paused) load(nextTrack());
          else { audio.pause(); loaded = false; current = -1; setPlaying(false); }
        }
        changed();
      },
      /** Play one track now, or pause it if it is the one playing. */
      toggle: function (index) {
        if (index === current && loaded) { if (audio.paused) play(); else audio.pause(); }
        else load(index);
      },
      playing: function () { return loaded && !audio.paused ? current : -1; },
      onChange: function (fn) { listener = fn; }
    };
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { Playlist: Playlist, trackKey: trackKey };
  else root.VerseClockMusic = { trackKey: trackKey, start: function (off) { return start(root.HYMNS, root.document, off); } };
})(typeof window !== 'undefined' ? window : this);
