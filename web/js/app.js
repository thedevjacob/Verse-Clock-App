/* Verse Clock page: rendering, looks and settings. Verse logic lives in core.js. */
(function () {
  'use strict';

  var Core = window.VerseCore;
  var Looks = window.VerseClockLooks;
  var Android = window.VerseClockAndroid || null;   // present inside the Android app
  var SETTINGS_KEY = 'verseclock.settings.v2';
  var NKJV_KEY = 'verseclock.nkjv.v1';
  var SHEET_IDLE_MS = 3 * 60 * 1000;               // settings close themselves after 3 idle minutes
  var CONTEXT_IDLE_MS = 90 * 1000;                 // the read-around view closes itself
  var HOLD_MS = 700;                               // how long to hold a verse to save it
  var SHEET_OPEN_MS = 450;                         // the sheet's slide-in, in clock.css

  var DEFAULT_FAVORITES = [
    'Psalm 22:1', 'Psalm 22:4', 'Psalm 26:1', 'Psalm 33:9', 'Psalm 45:11', 'Psalm 90:2',
    'Psalm 102:1', 'Psalm 118:105', 'Psalm 120:2', 'Numbers 6:24-26', 'Joshua 1:9',
    'Proverbs 3:5', 'Isaiah 40:31', 'Lamentations 3:22-23', 'Sirach 2:6',
    'Matthew 11:28', 'John 3:16', 'John 14:27', 'Romans 8:28', 'Philippians 4:13', '1 Peter 5:7'
  ];

  var DEFAULTS = {
    style: 'classic',
    dayColor: 'parchment',
    eveningColor: 'ember',
    autoEvening: true,
    eveningStart: '19:00',
    eveningEnd: '07:00',
    hour24: false,
    showAmPm: false,
    scale: 1,
    ntTranslation: 'NKJV',
    includeExtraBooks: false,
    musicOff: '',                    // songs switched off on the Songs tab, one key per line
    musicButtons: 'auto',            // 'side' (stacked), 'bottom' (in a row) or 'auto' to suit the screen
    useLight: true,                  // the Android app: dark colors when the room is dim
    favorites: DEFAULT_FAVORITES.join('\n')
  };

  var TR_NAMES = {
    LXX: 'Updated Brenton English Septuagint',
    NKJV: 'New King James Version',
    KJV: 'King James Version',
    WEB: 'World English Bible'
  };

  var SPECIAL_DAYS = window.SPECIAL_DAYS || [];   // optional, private: data/special-days.js
  var settings = loadSettings();
  var nkjv = null;         // { books, verseCount, source: 'bundled' | 'imported', name }
  var ntKey = 'KJV';       // the New Testament actually in use
  var library = null;
  var mainStage = null;
  var lastKey = '';
  var current = null;      // the state on screen
  var preview = null;      // { h, m, until } while "Try a time" is active
  var sheetTimer = null;
  var $ = function (id) { return document.getElementById(id); };
  var each = function (list, fn) { Array.prototype.forEach.call(list, fn); };

  // ------------------------------------------------------------- storage

  function loadSettings() {
    var s = {};
    try { s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') || {}; } catch (e) { s = {}; }
    var out = {};
    Object.keys(DEFAULTS).forEach(function (k) { out[k] = s[k] !== undefined ? s[k] : DEFAULTS[k]; });
    return out;
  }

  function saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* storage full or blocked */ }
  }

  function loadNkjv() {
    if (window.NKJV_DATA && window.NKJV_DATA.books) {
      return { books: window.NKJV_DATA.books, verseCount: window.NKJV_DATA.verseCount, source: 'bundled',
               name: window.NKJV_DATA.name || 'nkjv-nt.js' };
    }
    try {
      var saved = JSON.parse(localStorage.getItem(NKJV_KEY) || 'null');
      if (saved && saved.books) { saved.source = 'imported'; return saved; }
    } catch (e) { /* ignore */ }
    return null;
  }

  // ------------------------------------------------------------- library

  function ntSource() {
    var builtin = window.NT_BUILTIN || {};
    if (settings.ntTranslation === 'NKJV' && nkjv) return { key: 'NKJV', books: nkjv.books };
    var key = settings.ntTranslation !== 'NKJV' && builtin[settings.ntTranslation] ? settings.ntTranslation : 'KJV';
    return builtin[key] ? { key: key, books: builtin[key].books } : null;
  }

  function buildLibrary() {
    var translations = [{ key: 'LXX', books: window.BRENTON_DATA.books }];
    var nt = ntSource();
    ntKey = nt ? nt.key : '';
    if (nt) {
      translations.push({
        key: 'NT',
        books: Core.NT_BOOKS.filter(function (b) { return nt.books[b[0]]; }).map(function (b) {
          return { id: b[0], name: b[1], extra: false, chapters: nt.books[b[0]] };
        })
      });
    }
    library = new Core.Library(translations);
    lastKey = '';
  }

  function favoriteList() {
    return settings.favorites.split(/\n/).map(function (s) { return s.trim(); }).filter(Boolean);
  }

  function trName(tr) { return TR_NAMES[tr === 'NT' ? ntKey : tr] || tr; }

  // --------------------------------------------------------------- state

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function minutesOf(hhmm) { var p = String(hhmm || '0:0').split(':'); return (+p[0] || 0) * 60 + (+p[1] || 0); }

  var light = new Core.LightTracker();

  function isEvening(h24, m) {
    if (!settings.autoEvening) return false;
    if (settings.useLight && !preview && light.dark !== null) return light.dark;   // the room decides
    var t = h24 * 60 + m, a = minutesOf(settings.eveningStart), b = minutesOf(settings.eveningEnd);
    return a <= b ? (t >= a && t < b) : (t >= a || t < b);
  }

  /* The Android app reports the room's light about every two seconds. */
  function onLux(lux) {
    var before = light.dark;
    light.add(lux, Date.now());
    var el = $('light-status');
    if (el) {
      el.textContent = light.lux === null ? 'Room light: measuring…'
        : 'Room light: about ' + Math.round(light.lux) + ' lux, ' + (light.dark ? 'dim' : 'bright') +
          (settings.useLight ? '.' : ' (not used).');
    }
    if (light.dark !== before && settings.useLight && settings.autoEvening) render(false);
  }

  function computeState() {
    var now = new Date();
    if (preview && Date.now() > preview.until) { preview = null; updatePreviewUI(); }
    var day = preview && preview.date ? preview.date : now;      // "Try a day" in Settings
    var h24 = preview ? preview.h : now.getHours();
    var m = preview ? preview.m : now.getMinutes();
    var specials = Core.specialsOn(SPECIAL_DAYS, day);
    var specialRefs = Core.specialVerses(specials);
    var shownHour = settings.hour24 ? h24 : (h24 % 12 || 12);
    var verse = library.pick(day, shownHour, m, { includeExtraBooks: settings.includeExtraBooks,
                                                    favorites: specialRefs.length ? specialRefs : favoriteList() });
    var ref = null;
    if (verse) {
      var c = verse.displayC || verse.c;
      ref = {
        book: verse.name || library.bookName(verse.tr, verse.book),
        nums: c + ':' + verse.v + (verse.vEnd && verse.vEnd !== verse.v ? '–' + verse.vEnd : '')
      };
    }
    return {
      now: day,
      greeting: specials.length ? (function (g, e) { return e ? e + '\u2002' + g + '\u2002' + e : g; })(Core.greetingFor(specials, day), Core.greetingEmoji(specials)) : '',
      h24: h24,
      m: m,
      timeText: settings.hour24 ? pad(h24) + ':' + pad(m) : shownHour + ':' + pad(m),
      ampm: settings.hour24 || !settings.showAmPm ? '' : (h24 < 12 ? 'AM' : 'PM'),
      dateText: day.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }),
      evening: isEvening(h24, m),
      verse: verse,
      ref: ref
    };
  }

  // --------------------------------------------------------------- stage

  function newStage() {
    return $('stage-template').content.firstElementChild.cloneNode(true);
  }

  function fillStage(stage, st, styleId, colorId) {
    var fav = !st.verse || st.verse.favorite;
    stage.className = 'stage style-' + styleId + ' color-' + colorId + (fav ? ' is-fav' : '') + (st.greeting ? ' has-greet' : '');
    stage.querySelector('.s-greet').textContent = st.greeting;
    stage.style.setProperty('--scale', settings.scale);
    stage.querySelector('.s-hm').textContent = st.timeText;
    stage.querySelector('.s-ampm').textContent = st.ampm;
    stage.querySelector('.s-date').textContent = st.dateText;
    stage.querySelector('.s-book').textContent = st.ref && !fav ? st.ref.book : ' ';
    stage.querySelector('.s-verse').textContent = st.verse ? st.verse.text : '';
    stage.querySelector('.s-ref').textContent = st.ref ? st.ref.book + ' ' + st.ref.nums : '';
  }

  var VERSE_MAX = { verse: 10.5, twoup: 7.6, elegant: 7.4, simple: 4.6, corner: 6, caption: 6.2 };   // largest verse size, % of the clock's height

  /* Make the verse as large as fits its space. Results are cached: the color
     previews in Settings share the clock's style and text, so they reuse its size. */
  var fitCache = {};
  var fitCacheSize = 0;
  function fitStage(stage, w, h100) {
    var box = stage.querySelector('.s-verse-box'), p = stage.querySelector('.s-verse');
    if (!p.textContent) return;
    var styleId = (/style-(\w+)/.exec(stage.className) || [])[1];
    // The key uses the stage's known size, so a cache hit needs no layout at all.
    var key = [styleId, settings.scale, w, h100, /has-greet/.test(stage.className), document.body.classList.contains('music-bottom'), p.textContent].join('|');
    if (fitCache[key]) { p.style.fontSize = fitCache[key] + 'px'; return; }
    if (!box.clientHeight) return;
    var h = h100 / 100;
    // Whole pixels, so a handful of tries is enough.
    var lo = Math.floor(2 * h), hi = Math.ceil((VERSE_MAX[styleId] || 8) * h * settings.scale) + 1;
    while (hi - lo > 1) {
      var mid = (lo + hi) >> 1;
      p.style.fontSize = mid + 'px';
      if (p.scrollHeight <= box.clientHeight && p.scrollWidth <= box.clientWidth) lo = mid; else hi = mid;
    }
    p.style.fontSize = lo + 'px';
    if (++fitCacheSize > 300) { fitCache = {}; fitCacheSize = 0; }   // a day's worth of minutes is plenty
    fitCache[key] = lo;
  }

  function fitMain() { fitStage(mainStage, mainStage.clientWidth, mainStage.clientHeight); }

  /* Settings as they affect the picture. The favorites list only matters while a favorite is shown. */
  function settingsKey(st) {
    var copy = {};
    Object.keys(settings).forEach(function (k) { if (k !== 'favorites') copy[k] = settings[k]; });
    return JSON.stringify(copy) + (st.verse && st.verse.favorite ? settings.favorites : '');
  }

  /* Stacked up the side where the side margin is wide enough to hold them,
     otherwise in a row along the bottom, with the verse moved up to make room. */
  function applyMusicLayout() {
    var side = settings.musicButtons === 'side' ||
      (settings.musicButtons !== 'bottom' && window.innerWidth * 0.06 >= 49 && window.innerHeight >= 360);
    document.body.classList.toggle('music-bottom', !side && document.body.classList.contains('has-music'));
    var music = $('music');
    music.classList.toggle('row', !side);
  }

  function activeColor(st) { return st.evening ? settings.eveningColor : settings.dayColor; }

  function render(force) {
    var st = computeState();
    var key = [st.now.toDateString(), st.h24, st.m, st.evening, settingsKey(st), ntKey,
               nkjv ? nkjv.verseCount : 0].join('|');
    if (!force && key === lastKey) return;
    var first = !lastKey;
    lastKey = key;
    current = st;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', st.evening ? '#150e08' : '#f4e8cf');

    var swap = function () {
      applyMusicLayout();
      fillStage(mainStage, st, settings.style, activeColor(st));
      var music = $('music');          // the music button wears the clock's colors
      music.className = music.className.replace(/ ?color-\w+/g, '') + ' color-' + activeColor(st);
      fitMain();
      mainStage.classList.remove('changing');
    };
    if (first || force) { swap(); }
    else { mainStage.classList.add('changing'); setTimeout(swap, 560); }
    updateNowShowing();
  }


  function scheduleTick() {
    var now = new Date();
    setTimeout(function () { render(false); scheduleTick(); },
      (60 - now.getSeconds()) * 1000 - now.getMilliseconds() + 30);
  }

  // ------------------------------------------------------- settings sheet

  function openSheet() {
    var back = $('sheet-backdrop');
    if (!back.hidden) return;
    syncSettingsUI();
    back.hidden = false;
    showTab('favs');
    void back.offsetWidth;                    // start the transition from the hidden state
    back.classList.add('open');
    buildTiles(SHEET_OPEN_MS);         // draw previews once the sheet has finished sliding in
    poke();
  }

  function closeSheet() {
    var back = $('sheet-backdrop');
    if (back.hidden) return;
    clearTimeout(sheetTimer);
    back.classList.remove('open');
    saveSettings();
    if (tileObserver) tileObserver.disconnect();
    setTimeout(function () { back.hidden = true; $('style-grid').innerHTML = $('day-grid').innerHTML = $('evening-grid').innerHTML = ''; }, 450);
    render(false);                     // changes were drawn as they were made
  }

  function poke() {
    clearTimeout(sheetTimer);
    sheetTimer = setTimeout(closeSheet, SHEET_IDLE_MS);
  }

  function changed() { saveSettings(); render(true); }

  /* Preview tiles: real clock faces, drawn at 1280x800 and scaled down. */
  function makeTile(name, styleId, colorId, isOn, onPick) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tile' + (isOn ? ' on' : '');
    var frame = document.createElement('div');
    frame.className = 'tile-frame';
    var stage = newStage();
    frame.appendChild(stage);
    var label = document.createElement('span');
    label.className = 'tile-name';
    label.textContent = name;
    btn.appendChild(frame);
    btn.appendChild(label);
    btn.addEventListener('click', onPick);
    btn._paint = function () {
      fillStage(stage, current, styleId(), colorId());
      fitStage(stage, 1280, 800);
      stage.style.transform = 'scale(' + frame.clientWidth / 1280 + ')';
    };
    return btn;
  }

  function buildTiles(delayMs) {
    if ($('sheet-backdrop').hidden || $('tab-settings').hidden) return;   // previews only while they can be seen
    var st = current;
    var groups = [
      ['style-grid', Looks.styles, function (s) { return [function () { return s.id; }, function () { return activeColor(st); }, settings.style === s.id, function () { settings.style = s.id; }]; }],
      ['day-grid', Looks.colors.filter(function (c) { return !c.dark; }), function (c) { return [function () { return settings.style; }, function () { return c.id; }, settings.dayColor === c.id, function () { settings.dayColor = c.id; }]; }],
      ['evening-grid', Looks.colors.filter(function (c) { return c.dark; }), function (c) { return [function () { return settings.style; }, function () { return c.id; }, settings.eveningColor === c.id, function () { settings.eveningColor = c.id; }]; }]
    ];
    var tiles = [];
    groups.forEach(function (g) {
      var grid = $(g[0]);
      grid.innerHTML = '';
      g[1].forEach(function (item) {
        var a = g[2](item);
        var tile = makeTile(item.name, a[0], a[1], a[2], function () {
          a[3]();
          changed();
          buildTiles();                 // other previews follow the new choice
          poke();
        });
        grid.appendChild(tile);
        tiles.push(tile);
      });
    });
    // Paint a preview only when it scrolls into view, a couple per frame, so
    // opening and scrolling Settings stay smooth.
    if (tileObserver) tileObserver.disconnect();
    var build = ++tileBuild;
    if (delayMs) { setTimeout(function () { if (build === tileBuild) observeTiles(tiles); }, delayMs); }
    else observeTiles(tiles);
  }
  var tileObserver = null, tileBuild = 0;

  function observeTiles(tiles) {
    if (!('IntersectionObserver' in window)) { tiles.forEach(function (t) { t._paint(); }); return; }
    var queue = [], pumping = false;
    var pump = function () {
      for (var n = 0; n < 2 && queue.length; n++) { var t = queue.shift(); if (t.isConnected) t._paint(); }
      pumping = queue.length > 0;
      if (pumping) requestAnimationFrame(pump);
    };
    tileObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { tileObserver.unobserve(e.target); queue.push(e.target); }
      });
      if (!pumping && queue.length) { pumping = true; requestAnimationFrame(pump); }
    }, { root: document.querySelector('.sheet'), rootMargin: '300px 0px' });
    tiles.forEach(function (t) { tileObserver.observe(t); });
  }

  function syncSettingsUI() {
    each(document.querySelectorAll('.seg'), function (seg) {
      var val = String(settings[seg.getAttribute('data-setting')]);
      each(seg.children, function (b) { b.classList.toggle('on', b.getAttribute('data-value') === val); });
    });
    $('auto-evening').checked = !!settings.autoEvening;
    $('evening-start').value = settings.eveningStart;
    $('evening-end').value = settings.eveningEnd;
    $('show-ampm').checked = !!settings.showAmPm;
    $('use-light').checked = !!settings.useLight;
    $('scale').value = settings.scale;
    $('extra-books').checked = !!settings.includeExtraBooks;
    updateNtNote();
    updateNkjvStatus();
    updatePreviewUI();
    updateNowShowing();
  }

  function updateNowShowing() {
    var el = $('now-showing');
    if (!el || !current || !current.verse) return;
    el.textContent = (current.verse.favorite ? 'Favorite: ' : 'Now showing: ') + current.ref.book + ' ' + current.ref.nums +
      ' · ' + trName(current.verse.tr);
  }

  function updateNtNote() {
    var el = $('nt-note');
    if (settings.ntTranslation === 'NKJV' && !nkjv) {
      el.textContent = 'The NKJV isn’t loaded yet, so the King James Version is shown for now. Load the NKJV file below.';
      el.classList.add('error');
    } else {
      el.textContent = 'Showing the ' + TR_NAMES[ntKey] + ' for the New Testament.';
      el.classList.remove('error');
    }
  }

  // ------------------------------------------------------------- favorites

  function sameRef(a, b) {
    var x = Core.parseReference(a), y = Core.parseReference(b);
    return !!(x && y && x.book === y.book && x.c === y.c && x.v === y.v && x.vEnd === y.vEnd);
  }
  function isFavorite(text) { return favoriteList().some(function (f) { return sameRef(f, text); }); }

  function setFavorites(list) {
    settings.favorites = list.join('\n');
    saveSettings();
  }
  function removeFavorite(text) { setFavorites(favoriteList().filter(function (f) { return !sameRef(f, text); })); }

  /* "jn 3:16" as typed, written the way the clock writes it. */
  function tidyRef(typed) {
    var v = library.resolveFavorite(typed);
    if (!v) return null;
    var full = (v.name || library.bookName(v.tr, v.book)) + ' ' + (v.displayC || v.c) + ':' + v.v + (v.vEnd !== v.v ? '\u2013' + v.vEnd : '');
    return { ref: sameRef(full, typed) ? full : typed.trim(), verse: v };
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  /* One row: the reference and its first line. Tap to read it all, or remove it. */
  function favoriteRow(ref) {
    var verse = library.resolveFavorite(ref);
    var row = el('div', 'fav');
    var head = el('button', 'fav-head');
    head.type = 'button';
    head.appendChild(el('b', '', ref));
    head.appendChild(el('span', 'fav-snippet', verse ? Core.softVerse(verse.text) : 'Verse not found'));
    var body = el('div', 'fav-body');
    if (verse) body.appendChild(el('p', 'fav-text', Core.softVerse(verse.text)));
    var heart = el('button', 'fav-heart', '\u2665');
    heart.type = 'button';
    heart.setAttribute('aria-label', 'Remove ' + ref + ' from favorites');
    head.addEventListener('click', function () {
      var open = !row.classList.contains('open');
      each($('fav-list').children, function (r) { r.classList.remove('open'); });
      row.classList.toggle('open', open);
    });
    heart.addEventListener('click', function () {
      var before = favoriteList();
      removeFavorite(ref);
      var gone = el('div', 'fav gone');
      gone.appendChild(el('span', '', 'Removed ' + ref));
      var undo = el('button', '', 'Undo');
      undo.type = 'button';
      undo.addEventListener('click', function () {
        var now = favoriteList();
        now.splice(Math.min(before.indexOf(ref), now.length), 0, ref);
        setFavorites(now);
        gone.parentNode.replaceChild(favoriteRow(ref), gone);
      });
      gone.appendChild(undo);
      row.parentNode.replaceChild(gone, row);
    });
    row.appendChild(head);
    row.appendChild(heart);
    row.appendChild(body);
    return row;
  }

  function buildFavorites() {
    var list = $('fav-list');
    list.innerHTML = '';
    favoriteList().reverse().forEach(function (ref) { list.appendChild(favoriteRow(ref)); });   // newest first
    if (!list.firstChild) list.appendChild(el('p', 'note', 'Nothing saved yet.'));
  }

  // ----------------------------------------------------------------- tabs

  function showTab(name) {
    each(document.querySelectorAll('.tabs button'), function (b) {
      var on = b.getAttribute('data-tab') === name;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on);
      $('tab-' + b.getAttribute('data-tab')).hidden = !on;
    });
    if (name === 'favs') {
      $('fav-input').value = '';
      $('fav-preview').textContent = '';
      buildFavorites();
    }
    if (name === 'songs') buildSongs();
    document.querySelector('.sheet').scrollTop = 0;
    if (name === 'settings') buildTiles();
  }

  // ---------------------------------------------------------------- songs

  var player = null;

  function offList() { return settings.musicOff.split('\n').filter(Boolean); }

  /* "songs/Church Name - Album Name" -> what to call it on screen. */
  function albumOf(folder) {
    var parts = String(folder || '').split('/'), name = parts.pop() || 'Other', cut = name.indexOf(' - ');
    return { group: parts[0] === 'hymns' ? 'Hymns' : 'Songs',
             title: cut < 0 ? name : name.slice(cut + 3), by: cut < 0 ? '' : name.slice(0, cut) };
  }

  function makeSwitch(label, onChange) {
    var input = el('input', 'switch');
    input.type = 'checkbox';
    input.setAttribute('aria-label', label);
    input.addEventListener('change', onChange);
    return input;
  }

  function setSongs(keys, on) {
    var off = offList().filter(function (k) { return keys.indexOf(k) < 0; });
    if (!on) off = off.concat(keys);
    settings.musicOff = off.join('\n');
    saveSettings();
    if (player) player.setOff(off);
    paintSongs();
  }

  /* One album: a header with a switch for all of it, and its songs underneath. */
  function albumCard(album) {
    var card = el('div', 'list album'), head = el('div', 'album-head');
    var open = el('button', 'album-open');
    open.type = 'button';
    open.appendChild(el('b', '', album.title));
    open.appendChild(el('span', 'album-by', album.by));
    open.appendChild(el('span', 'album-count'));
    open.addEventListener('click', function () { card.classList.toggle('open'); });
    var all = makeSwitch('Play ' + album.title, function () { setSongs(album.keys, this.checked); });
    head.appendChild(open);
    head.appendChild(all);
    card.appendChild(head);
    var rows = el('div', 'album-songs');
    album.tracks.forEach(function (index, n) {
      var row = el('div', 'song'), name = el('button', 'song-name', window.HYMNS[index].title);
      name.type = 'button';
      name.setAttribute('data-index', index);
      name.addEventListener('click', function () { if (player) player.toggle(index); });
      var sw = makeSwitch('Play ' + window.HYMNS[index].title, function () { setSongs([album.keys[n]], this.checked); });
      sw.setAttribute('data-key', album.keys[n]);
      row.appendChild(name);
      row.appendChild(sw);
      rows.appendChild(row);
    });
    card.appendChild(rows);
    card._keys = album.keys;
    return card;
  }

  function buildSongs() {
    var box = $('song-groups');
    if (!player || box.firstChild) { paintSongs(); return; }     // built once; keeps what is opened
    var albums = [], byFolder = {};
    window.HYMNS.forEach(function (t, i) {
      var folder = t.folder || '';
      if (!byFolder[folder]) {
        byFolder[folder] = albumOf(folder);
        byFolder[folder].tracks = [];
        byFolder[folder].keys = [];
        albums.push(byFolder[folder]);
      }
      byFolder[folder].tracks.push(i);
      byFolder[folder].keys.push(window.VerseClockMusic.trackKey(t));
    });
    ['Songs', 'Hymns'].forEach(function (group) {
      var mine = albums.filter(function (a) { return a.group === group; });
      if (!mine.length) return;
      var section = el('section', 'group');
      section.appendChild(el('h3', '', group));
      mine.forEach(function (a) { section.appendChild(albumCard(a)); });
      box.appendChild(section);
    });
    paintSongs();
  }

  /* Bring switches, counts and the playing mark up to date. */
  function paintSongs() {
    if (!player) return;
    var off = {}, total = window.HYMNS.length, count = 0, playing = player.playing();
    offList().forEach(function (k) { off[k] = true; });
    window.HYMNS.forEach(function (t) { if (!off[window.VerseClockMusic.trackKey(t)]) count++; });
    $('songs-summary').textContent = count + ' of ' + total + ' will play, shuffled. Tap a name to hear it; switch off any you don\u2019t want.';
    each(document.querySelectorAll('.album'), function (card) {
      var on = card._keys.filter(function (k) { return !off[k]; }).length;
      card.querySelector('.album-count').textContent = on === card._keys.length ? on + ' songs' : on + ' of ' + card._keys.length;
      card.querySelector('.album-head input').checked = on > 0;
    });
    each(document.querySelectorAll('.song'), function (row) {
      var input = row.querySelector('input'), name = row.querySelector('.song-name');
      input.checked = !off[input.getAttribute('data-key')];
      row.classList.toggle('playing', +name.getAttribute('data-index') === playing);
    });
  }

  function bindFavorites() {
    each(document.querySelectorAll('.tabs button'), function (b) {
      b.addEventListener('click', function () { showTab(b.getAttribute('data-tab')); });
    });
    $('fav-input').addEventListener('input', function () {
      var found = tidyRef(this.value), out = $('fav-preview');
      out.classList.remove('error');
      out.textContent = found ? found.ref + ' \u2014 ' + Core.softVerse(found.verse.text) : '';
    });
    $('fav-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var typed = $('fav-input').value, found = tidyRef(typed), out = $('fav-preview');
      if (!typed.trim()) return;
      out.classList.toggle('error', !found);
      if (!found) { out.textContent = 'No verse found for that. Try a form like John 3:16.'; return; }
      if (isFavorite(found.ref)) { out.textContent = found.ref + ' is already in your favorites.'; return; }
      setFavorites(favoriteList().concat(found.ref));
      $('fav-input').value = '';
      $('fav-input').blur();
      out.textContent = 'Added ' + found.ref + '.';
      buildFavorites();
    });
    $('ctx-fav').addEventListener('click', function (ev) {
      ev.stopPropagation();                  // the card itself closes on tap
      var ref = this.getAttribute('data-ref');
      if (isFavorite(ref)) removeFavorite(ref); else setFavorites(favoriteList().concat(ref));
      paintContextHeart(ref);
      armContextTimer();
    });
  }

  function paintContextHeart(ref) {
    var on = isFavorite(ref), b = $('ctx-fav');
    b.setAttribute('data-ref', ref);
    b.textContent = on ? '\u2665 Saved' : '\u2661 Save';
    b.classList.toggle('on', on);
    b.hidden = !library.resolveFavorite(ref);
  }

  function updateNkjvStatus(extra) {
    var el = $('nkjv-status');
    var text = !nkjv
      ? 'No NKJV file loaded on this device.'
      : 'NKJV New Testament ' + (nkjv.source === 'bundled' ? 'built in' : 'loaded from “' + (nkjv.name || 'file') + '”') +
        ': ' + Object.keys(nkjv.books).length + ' books, ' + Number(nkjv.verseCount).toLocaleString() + ' verses.';
    el.textContent = text + (extra ? ' ' + extra : '');
    el.classList.remove('error');
    $('nkjv-remove').disabled = !nkjv || nkjv.source !== 'imported';
    $('nkjv-export-js').disabled = !nkjv;
    $('nkjv-export-html').disabled = !nkjv;
  }

  function showNkjvError(msg) {
    var el = $('nkjv-status');
    el.textContent = msg;
    el.classList.add('error');
  }

  function importNkjv(file) {
    var reader = new FileReader();
    showNkjvError('Reading “' + file.name + '”…');
    reader.onerror = function () { showNkjvError('Could not read that file.'); };
    reader.onload = function () {
      var result;
      try { result = Core.parseBibleFile(reader.result); }
      catch (e) { showNkjvError('Could not read that file: ' + e.message); return; }
      if (result.verseCount < 100) {
        showNkjvError('No New Testament verses were found in “' + file.name + '” (read as ' + result.format + ').' +
          (result.unknownBooks.length ? ' Unrecognised book names: ' + result.unknownBooks.slice(0, 8).join(', ') + '.' : '') +
          ' See the README for the file layouts Verse Clock understands.');
        return;
      }
      var record = { books: result.books, verseCount: result.verseCount, name: file.name, loaded: new Date().toISOString() };
      try { localStorage.setItem(NKJV_KEY, JSON.stringify(record)); }
      catch (e) { showNkjvError('The file was read, but there was no room to store it on this device.'); return; }
      if (!nkjv || nkjv.source !== 'bundled') { record.source = 'imported'; nkjv = record; }
      settings.ntTranslation = 'NKJV';
      saveSettings();
      buildLibrary();
      var notes = [];
      if (result.bookCount < 27) notes.push('Only ' + result.bookCount + ' of 27 books were found.');
      else if (result.verseCount < 7900) notes.push('A complete New Testament has about 7,950 verses; some may be missing.');
      if (result.skippedOT) notes.push('Skipped ' + result.skippedOT.toLocaleString() + ' Old Testament verses (the Septuagint is used for those).');
      render(true);
      syncSettingsUI();
      updateNkjvStatus(notes.join(' '));
    };
    reader.readAsText(file);
  }

  function download(filename, text, type) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type }));
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }

  function nkjvScriptText() {
    var payload = { name: nkjv.name, verseCount: nkjv.verseCount, books: nkjv.books };
    return '// NKJV New Testament for Verse Clock. Personal use only; do not publish or commit this file.\n' +
      'window.NKJV_DATA = ' + JSON.stringify(payload).replace(/</g, '\\u003c') + ';\n';
  }

  /* In the single-file version, rebuild this page from its own <head> with the NKJV added. */
  function exportStandaloneWithNkjv() {
    var parts = [];
    each(document.head.children, function (el) {
      if (el.hasAttribute('data-nkjv')) return;
      if (el.getAttribute('data-role') === 'core') parts.push('<script data-nkjv>\n' + nkjvScriptText() + '</' + 'script>');
      parts.push(el.outerHTML);
    });
    download('verse-clock-with-nkjv.html',
      '<!DOCTYPE html>\n<html lang="en" data-standalone="1">\n<head>\n' + parts.join('\n') + '\n</head>\n<body></body>\n</html>\n',
      'text/html');
  }

  function updatePreviewUI() {
    var banner = $('preview-banner');
    if (preview) {
      banner.hidden = false;
      banner.textContent = 'Preview ' + (preview.date ? preview.date.toLocaleDateString(undefined, { month: 'long', day: 'numeric' }) + ' ' : '') +
        pad(preview.h) + ':' + pad(preview.m) + ' — back to the real time in a minute';
    } else {
      banner.hidden = true;
      if ($('preview-time')) $('preview-time').value = '';
      if ($('preview-date')) $('preview-date').value = '';
    }
  }

  function bindSettings() {
    var sheet = document.querySelector('.sheet');
    ['pointerdown', 'input', 'scroll'].forEach(function (ev) { sheet.addEventListener(ev, poke, true); });

    each(document.querySelectorAll('.seg'), function (seg) {
      seg.addEventListener('click', function (ev) {
        var b = ev.target.closest('button');
        if (!b) return;
        var raw = b.getAttribute('data-value');
        var name = seg.getAttribute('data-setting');
        settings[name] = raw === 'true' ? true : raw === 'false' ? false : raw;
        if (name === 'ntTranslation') buildLibrary();
        changed(); syncSettingsUI(); buildTiles();
      });
    });
    var toggle = function (id, key) {
      $(id).addEventListener('change', function () { settings[key] = this.checked; changed(); buildTiles(); });
    };
    toggle('auto-evening', 'autoEvening');
    toggle('show-ampm', 'showAmPm');
    toggle('use-light', 'useLight');
    toggle('extra-books', 'includeExtraBooks');
    $('scale').addEventListener('change', function () { settings.scale = +this.value; changed(); buildTiles(); });
    $('evening-start').addEventListener('change', function () { if (this.value) { settings.eveningStart = this.value; changed(); } });
    $('evening-end').addEventListener('change', function () { if (this.value) { settings.eveningEnd = this.value; changed(); } });
    bindFavorites();
    // "Try a time" / "Try a day": show how the clock looks at another moment, for a minute.
    var startPreview = function () {
      var t = $('preview-time').value, d = $('preview-date').value;
      if (!t && !d) { preview = null; updatePreviewUI(); render(true); buildTiles(); return; }
      var now = new Date(), p = t ? t.split(':') : [now.getHours(), now.getMinutes()], q = d.split('-');
      preview = { h: +p[0], m: +p[1], until: Date.now() + 75 * 1000,
                  date: d ? new Date(+q[0], +q[1] - 1, +q[2], +p[0], +p[1]) : null };
      updatePreviewUI(); render(true); buildTiles();
    };
    $('preview-time').addEventListener('change', startPreview);
    $('preview-date').addEventListener('change', startPreview);
    $('preview-clear').addEventListener('click', function () { preview = null; updatePreviewUI(); render(true); buildTiles(); });
    $('ctx-settings').addEventListener('click', function (ev) { ev.stopPropagation(); closeContext(); openSheet(); });
    $('nkjv-import').addEventListener('click', function () { $('nkjv-file').value = ''; $('nkjv-file').click(); });
    $('nkjv-file').addEventListener('change', function () { if (this.files && this.files[0]) importNkjv(this.files[0]); });
    $('nkjv-remove').addEventListener('click', function () {
      localStorage.removeItem(NKJV_KEY);
      nkjv = loadNkjv();
      buildLibrary(); render(true); syncSettingsUI();
    });
    $('nkjv-export-js').addEventListener('click', function () { if (nkjv) download('nkjv-nt.js', nkjvScriptText(), 'text/javascript'); });
    $('nkjv-export-html').addEventListener('click', function () { if (nkjv) exportStandaloneWithNkjv(); });
    $('fullscreen').addEventListener('click', function () {
      var el = document.documentElement;
      (el.requestFullscreen || el.webkitRequestFullscreen || function () {}).call(el);
      requestWakeLock();
    });
    $('settings-done').addEventListener('click', closeSheet);
    $('sheet-backdrop').addEventListener('click', function (ev) { if (ev.target === this) closeSheet(); });
  }

  // ------------------------------------------------- tap, hold and read around

  /* Tap the verse: read the verses around it. Hold it: keep it as a favorite.
     Tap the time or anywhere else: Settings. */
  function bindClockTouch() {
    var clock = $('clock'), timer = null, held = false, sx = 0, sy = 0, block = null;
    var inVerse = function (el) { return el && el.closest && el.closest('.s-verse-block'); };
    var cancel = function () {
      clearTimeout(timer); timer = null;
      if (block) block.classList.remove('pressing');
      block = null;
    };
    clock.addEventListener('pointerdown', function (ev) {
      held = false;
      block = inVerse(ev.target);
      if (!block || !current || !current.verse) { block = null; return; }
      sx = ev.clientX; sy = ev.clientY;
      block.classList.add('pressing');
      timer = setTimeout(function () { held = true; cancel(); saveFavorite(); }, HOLD_MS);
    });
    clock.addEventListener('pointermove', function (ev) {
      if (timer && Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) > 14) cancel();
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { clock.addEventListener(n, cancel); });
    clock.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
    clock.addEventListener('click', function (ev) {
      if (held) { held = false; return; }                      // the press was a hold, not a tap
      if (inVerse(ev.target) && current && current.verse) openContext(); else openSheet();
    });
  }

  var toastTimer = null;
  function toast(text) {
    var el = $('toast');
    el.textContent = text;
    el.hidden = false;
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('show');
      setTimeout(function () { el.hidden = true; }, 400);
    }, 2600);
  }

  function saveFavorite() {
    var v = current && current.verse;
    if (!v) return;
    var text = current.ref.book + ' ' + current.ref.nums;
    if (isFavorite(text)) { toast('Already in your favorites'); return; }
    if (!library.resolveFavorite(text)) { toast('That verse can’t be saved'); return; }
    settings.favorites = settings.favorites.replace(/\s+$/, '') + '\n' + text;
    saveSettings();
    toast('Saved to your favorites: ' + text);
  }

  var ctxTimer = null;
  function armContextTimer() { clearTimeout(ctxTimer); ctxTimer = setTimeout(closeContext, CONTEXT_IDLE_MS); }

  /* Show the verse with up to two verses either side. Fewer are shown until the
     whole thing fits without scrolling, with "…" where verses were left out. */
  var CONTEXT_TRIES = [[2, 2], [2, 1], [1, 2], [1, 1], [1, 0], [0, 1], [0, 0]];

  function paintContext(v, before, after) {
    var rows = library.context(v, before, after), body = $('ctx-body');
    var all = library.context(v, 99, 99);
    body.innerHTML = '';
    var p = document.createElement('p');
    var gap = function () { var g = document.createElement('span'); g.className = 'gap'; g.textContent = '… '; p.appendChild(g); };
    if (rows.length && all.length && rows[0].n > all[0].n) gap();
    rows.forEach(function (r) {
      var sup = document.createElement('sup'); sup.textContent = r.n;
      var span = document.createElement('span'); span.textContent = r.text + ' ';
      if (r.on) span.className = 'on';
      p.appendChild(sup); p.appendChild(span);
    });
    if (rows.length && all.length && rows[rows.length - 1].n < all[all.length - 1].n) gap();
    body.appendChild(p);
    return p;
  }

  function openContext() {
    var v = current && current.verse;
    if (!v || !library.context(v, 0, 0).length) return;
    var el = $('ctx'), body = $('ctx-body');
    el.className = 'ctx color-' + activeColor(current);
    $('ctx-ref').textContent = current.ref.book + ' ' + current.ref.nums + ' · ' + trName(v.tr);
    paintContextHeart(current.ref.book + ' ' + current.ref.nums);
    el.hidden = false;                       // laid out but still transparent, so it can be measured
    var fits = function () { return body.scrollHeight <= body.clientHeight + 1; };
    var p = null;
    for (var i = 0; i < CONTEXT_TRIES.length; i++) {
      p = paintContext(v, CONTEXT_TRIES[i][0], CONTEXT_TRIES[i][1]);
      p.style.fontSize = '';
      if (fits()) break;
    }
    if (!fits()) {                           // a very long verse on its own: make the text smaller
      var size = parseFloat(getComputedStyle(p).fontSize);
      while (!fits() && size > 14) { size -= 1; p.style.fontSize = size + 'px'; }
    }
    void el.offsetWidth;
    el.classList.add('open');
    armContextTimer();
  }

  function closeContext() {
    var el = $('ctx');
    if (el.hidden) return;
    clearTimeout(ctxTimer);
    el.classList.remove('open');
    setTimeout(function () { if (!el.classList.contains('open')) el.hidden = true; }, 300);
  }

  // ------------------------------------------------------- screen wake lock

  var wakeLock = null;
  function requestWakeLock() {
    var status = $('wakelock-status');
    if (Android) return;  // the app keeps the screen on itself
    if (!('wakeLock' in navigator)) {
      if (status) status.textContent = 'This browser can’t keep the screen on; the Android app can.';
      return;
    }
    navigator.wakeLock.request('screen').then(function (lock) {
      wakeLock = lock;
      if (status) status.textContent = 'The screen is kept on while this page is open.';
      lock.addEventListener('release', function () { wakeLock = null; });
    }).catch(function () {
      if (status) status.textContent = 'Tap “Full screen” to keep the screen on.';
    });
  }

  // ------------------------------------------------------------------ init

  function init() {
    document.body.appendChild($('app-template').content.cloneNode(true));
    if (Android) document.body.classList.add('is-app');
    if (document.documentElement.hasAttribute('data-standalone')) document.body.classList.add('is-standalone');

    mainStage = newStage();
    $('clock').appendChild(mainStage);
    if (!window.BRENTON_DATA) {
      mainStage.querySelector('.s-verse').textContent = 'The Septuagint data file (data/brenton-ot.js) is missing.';
      return;
    }
    nkjv = loadNkjv();
    buildLibrary();
    bindSettings();

    bindClockTouch();
    if (window.VerseClockMusic) player = window.VerseClockMusic.start(offList());
    if (player) player.onChange(function () { if (!$('sheet-backdrop').hidden && !$('tab-songs').hidden) paintSongs(); });
    $('ctx').addEventListener('click', closeContext);

    window.addEventListener('resize', function () {
      applyMusicLayout();
      fitMain();
      if (!$('sheet-backdrop').hidden) buildTiles();
    });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') { render(true); if (!wakeLock) requestWakeLock(); }
    });
    window.verseClockOnResume = function () { render(true); };
    window.verseClockLux = onLux;
    window.verseClockBack = function () {
      if (!$('ctx').hidden) { closeContext(); return true; }
      if ($('sheet-backdrop').hidden) return false;
      closeSheet();
      return true;
    };

    var start = function () {
      render(true);
      if (Android && Android.ready) { try { Android.ready(); } catch (e) { /* older app */ } }
      scheduleTick();
      setInterval(function () { render(false); }, 15000);   // catches sleep/wake and clock changes
      requestWakeLock();
    };
    // Wait for the bundled fonts so the first fit uses the right letter widths.
    if (document.fonts && document.fonts.load) {
      Promise.all(['Inter', 'Lora', 'EB Garamond', 'Fraunces', 'Cinzel'].map(function (f) {
        return document.fonts.load('20px "' + f + '"').catch(function () {});
      })).then(start, start);
    } else start();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
