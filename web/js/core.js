/*
 * Verse Clock core: book names, NKJV file reader, verse index and picker.
 * No DOM access here, so the same file runs in the page and in Node tests.
 * Written in plain ES2015 so older Android WebViews can run it.
 */
(function (root) {
  'use strict';

  // ---------------------------------------------------------------- books

  var NT_BOOKS = [
    ['MAT', 'Matthew', 'matt mat mt'],
    ['MRK', 'Mark', 'mrk mar mk mr'],
    ['LUK', 'Luke', 'luk lk lu'],
    ['JHN', 'John', 'jhn jn joh'],
    ['ACT', 'Acts', 'act ac actsoftheapostles'],
    ['ROM', 'Romans', 'rom ro rm'],
    ['1CO', '1 Corinthians', '1cor 1co'],
    ['2CO', '2 Corinthians', '2cor 2co'],
    ['GAL', 'Galatians', 'gal ga'],
    ['EPH', 'Ephesians', 'eph ephes'],
    ['PHP', 'Philippians', 'phil php phl pp'],
    ['COL', 'Colossians', 'col'],
    ['1TH', '1 Thessalonians', '1thess 1thes 1th'],
    ['2TH', '2 Thessalonians', '2thess 2thes 2th'],
    ['1TI', '1 Timothy', '1tim 1ti'],
    ['2TI', '2 Timothy', '2tim 2ti'],
    ['TIT', 'Titus', 'tit'],
    ['PHM', 'Philemon', 'philem phm phlm'],
    ['HEB', 'Hebrews', 'heb'],
    ['JAS', 'James', 'jas jm jam'],
    ['1PE', '1 Peter', '1pet 1pe 1pt'],
    ['2PE', '2 Peter', '2pet 2pe 2pt'],
    ['1JN', '1 John', '1jn 1jo 1joh 1jhn'],
    ['2JN', '2 John', '2jn 2jo 2joh 2jhn'],
    ['3JN', '3 John', '3jn 3jo 3joh 3jhn'],
    ['JUD', 'Jude', 'jud jd'],
    ['REV', 'Revelation', 'rev re rv revelations apocalypse revelationofjohn']
  ];

  // Standard 66-book order: numbers 1-39 are the Hebrew-canon OT.
  var OT_66 = ('GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ' +
    'ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL').split(' ');

  // Aliases for the Brenton (Septuagint) book ids used in data/brenton-ot.js.
  // Used for favourites and for recognising (and skipping) OT books in an NKJV file.
  var OT_ALIASES = {
    GEN: 'genesis gen gn ge', EXO: 'exodus exod exo ex', LEV: 'leviticus lev lv',
    NUM: 'numbers num nm nb', DEU: 'deuteronomy deut deu dt', JOS: 'joshua josh jos',
    JDG: 'judges judg jdg', RUT: 'ruth rut ru rth',
    '1SA': '1samuel 1sam 1sa 1sm 1kingdoms 1reigns', '2SA': '2samuel 2sam 2sa 2sm 2kingdoms 2reigns',
    '1KI': '1kings 1kgs 1ki 3kingdoms 3reigns', '2KI': '2kings 2kgs 2ki 4kingdoms 4reigns',
    '1CH': '1chronicles 1chron 1chr 1ch 1paralipomenon', '2CH': '2chronicles 2chron 2chr 2ch 2paralipomenon',
    EZR: 'ezra ezr ezranehemiah ezraandnehemiah 2esdras',
    TOB: 'tobit tob tb', JDT: 'judith jdt jdth', ESG: 'esther est esth esg',
    '1MA': '1maccabees 1macc 1mac 1ma', '2MA': '2maccabees 2macc 2mac 2ma',
    '3MA': '3maccabees 3macc 3mac 3ma', '4MA': '4maccabees 4macc 4mac 4ma',
    JOB: 'job jb', PSA: 'psalm psalms ps psa pss psm', PRO: 'proverbs prov pro prv pr',
    ECC: 'ecclesiastes eccl ecc eccles qoheleth', SOL: 'songofsongs songofsolomon song sos sng sol canticles',
    WIS: 'wisdom wisdomofsolomon wis', SIR: 'sirach sir ecclesiasticus ecclus',
    HOS: 'hosea hos', AMO: 'amos amo am', MIC: 'micah mic', JOE: 'joel joe jol jl',
    OBA: 'obadiah obad oba ob', JON: 'jonah jon jnh', NAH: 'nahum nah nam na',
    HAB: 'habakkuk hab', ZEP: 'zephaniah zeph zep', HAG: 'haggai hag', ZEC: 'zechariah zech zec',
    MAL: 'malachi mal', ISA: 'isaiah isa is', JER: 'jeremiah jer', BAR: 'baruch bar',
    LAM: 'lamentations lam', EPJ: 'epistleofjeremiah letterofjeremiah epj lje',
    EZE: 'ezekiel ezek eze ezk', DNG: 'daniel dan dn dng dag', SUS: 'susanna sus',
    BEL: 'belandthedragon bel', '1ES': '1esdras 1esd 1es', PRM: 'prayerofmanasseh prman man prm manasseh',
    // Nehemiah is chapters 11-23 of Brenton's Ezra-Nehemiah (2 Esdras).
    NEH: 'nehemiah neh ne'
  };

  var NT_IDS = NT_BOOKS.map(function (b) { return b[0]; });
  var NT_NAMES = {};
  var ALIAS = {}; // normalised name -> { id, nt, chapterOffset }

  function addAlias(name, entry) {
    var key = normName(name);
    if (key && !ALIAS[key]) ALIAS[key] = entry;
  }

  function normName(s) {
    s = String(s).toLowerCase().replace(/[._]/g, ' ').replace(/\s+/g, ' ').trim();
    s = s.replace(/^(the )?(holy )?(gospel )?(according )?(to |of )?(saint |st )?/, function (m) {
      return /gospel|according|saint|st /.test(m) ? '' : m;
    });
    s = s.replace(/^the (first|second|third|1st|2nd|3rd) (general )?(epistle|letter) (general )?(of )?(paul )?(the apostle )?(to )?(the )?/, '$1 ');
    s = s.replace(/^(the )?(general )?(epistle|letter) (general )?(of )?(paul )?(the apostle )?(to )?(the )?/, '');
    s = s.replace(/^the /, '');
    s = s.replace(/^(first|1st|i)\b/, '1').replace(/^(second|2nd|ii)\b/, '2').replace(/^(third|3rd|iii)\b/, '3');
    s = s.replace(/^(iv|fourth|4th)\b/, '4');
    return s.replace(/[^a-z0-9]/g, '');
  }

  NT_BOOKS.forEach(function (b) {
    var entry = { id: b[0], nt: true, chapterOffset: 0 };
    NT_NAMES[b[0]] = b[1];
    addAlias(b[0], entry);
    addAlias(b[1], entry);
    b[2].split(' ').forEach(function (a) { addAlias(a, entry); });
  });
  Object.keys(OT_ALIASES).forEach(function (id) {
    var entry = id === 'NEH' ? { id: 'EZR', nt: false, chapterOffset: 10 } : { id: id, nt: false, chapterOffset: 0 };
    addAlias(id, entry);
    OT_ALIASES[id].split(' ').forEach(function (a) { addAlias(a, entry); });
  });
  // Plain USFM ids for books Brenton files under another id.
  'EST:ESG SNG:SOL EZK:EZE DAN:DNG JOL:JOE NAM:NAH MAN:PRM LJE:EPJ DAG:DNG'.split(' ').forEach(function (p) {
    var kv = p.split(':');
    if (!ALIAS[kv[0].toLowerCase()]) ALIAS[kv[0].toLowerCase()] = { id: kv[1], nt: false, chapterOffset: 0 };
  });

  function resolveBook(name) {
    if (name === null || name === undefined) return null;
    return ALIAS[normName(name)] || null;
  }

  // ------------------------------------------------------- text cleanup

  function cleanText(s) {
    return String(s)
      .replace(/<[^>]*>/g, ' ')          // HTML / XML tags
      .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      .replace(/\\(w|add|nd|wj|qt|it|bd|sc|em|k|tl)\*?\s?/g, '')  // USFM character markers
      .replace(/\|[a-z]+="[^"]*"/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // ------------------------------------------------ display polish
  // A verse is cut out of running text, so it may start mid-sentence, end on a
  // comma, or hold only one half of a quotation. polishVerse makes it read as
  // a whole: curly quotes, the missing half of each quote added, a capital
  // first letter, and "…" where the sentence carries on into the next verse.

  function polishVerse(raw) {
    var s = String(raw || '')
      .replace(/\[([^\]]*)\]/g, '$1')               // supplied words, printed as [it to be so]
      .replace(/\s*--\s*/g, '—')                    // typed dash
      .replace(/\s+/g, ' ').trim()
      .replace(/^(["“‘']) +/, '$1')                 // '" You are' -> '"You are'
      .replace(/[\s"'“”‘’]+$/, function (m) { return m.replace(/\s+/g, ''); });
    if (!s) return s;
    var tailAt = s.search(/["'“”‘’]*$/);            // quote marks after the last word all close
    var out = s.split(''), stack = [], strays = [];
    for (var i = 0; i < out.length; i++) {
      var ch = out[i];
      if (!/["'“”‘’]/.test(ch)) continue;
      var kind = /["“”]/.test(ch) ? 'd' : 's';
      var prev = i ? s.charAt(i - 1) : ' ', next = s.charAt(i + 1);
      var atEnd = i >= tailAt, opens;
      if (atEnd) opens = false;
      else if ((ch === '"' || ch === "'") && prev === ' ' && next === ' ') {
        // Spaced on both sides: closes the open quote of its kind, else opens one.
        opens = stack[stack.length - 1] !== kind;
        if (opens) out[i + 1] = ''; else out[i - 1] = '';
      } else if (ch === '“' || ch === '‘') opens = true;
      else if (ch === '"') opens = /[\s(\[—–“‘']/.test(prev) && next !== ' ';
      else if (ch === "'") opens = /[\s(\[—–"“]/.test(prev) && /[A-Za-z0-9]/.test(next);
      else opens = false;
      if (opens) { stack.push(kind); out[i] = kind === 'd' ? '“' : '‘'; continue; }
      out[i] = kind === 'd' ? '”' : '’';
      if (kind === 'd') {
        var at = stack.lastIndexOf('d');
        if (at >= 0) stack.length = at;              // also closes a single quote left open inside
        else if (!stack.length) strays.push(i);
      } else if (/[A-Za-z]/.test(prev) && /[A-Za-z]/.test(next)) {
        // apostrophe: Lord’s
      } else if (stack[stack.length - 1] === 's') stack.pop();
      else if (!stack.length && (atEnd || /[.,!?;:]/.test(prev))) strays.push(i);
    }
    // A closing mark with no opener means the quote began in an earlier verse:
    // add the opener at the start. But if the verse already starts with its own
    // quote, the strays at the end belong to an outer quotation; drop them
    // rather than stack three quote marks at the start.
    var lead = strays.map(function (k) { return out[k] === '”' ? '“' : '‘'; }).reverse().join('');
    if (lead && /^["“‘']/.test(s) && strays.every(function (k) { return k >= tailAt; })) {
      strays.forEach(function (k) { out[k] = ''; });
      lead = '';
    }
    s = out.join('').replace(/([”’]) (?=[”’](?:$|[\s.,;:!?…]))/g, '$1');  // ’ ” -> ’”
    // End: keep any closing quotes, mark a sentence that carries on.
    var tail = /[”’)]*$/.exec(s)[0], body = s.slice(0, s.length - tail.length);
    if (/[,;:—–-]$/.test(body)) body = body.replace(/\s*[,;:—–-]$/, '…');
    else if (/[A-Za-z0-9]$/.test(body)) body += '…';
    var close = stack.reverse().map(function (q) { return q === 'd' ? '”' : '’'; }).join('');
    s = lead + body + tail + close;
    // Start: capitalise a verse that begins mid-sentence ("and Jesse..." -> "And Jesse...").
    return s.replace(/^([“‘(]*)([a-z])/, function (m, q, c) { return q + c.toUpperCase(); });
  }


  /** Light tidy for verses shown in running text: curly quotes and no [brackets], nothing added. */
  function softVerse(raw) {
    var s = String(raw || '').replace(/\[([^\]]*)\]/g, '$1').replace(/\s*--\s*/g, '—').replace(/\s+/g, ' ').trim();
    return s.replace(/"/g, function (m, i) {
      var prev = i ? s.charAt(i - 1) : ' ';
      return /[\s(\[—–‘]/.test(prev) ? '“' : '”';
    }).replace(/'/g, function (m, i) {
      var prev = i ? s.charAt(i - 1) : ' ', next = s.charAt(i + 1);
      return /[\s(\[—–“]/.test(prev) && /[A-Za-z0-9]/.test(next) ? '‘' : '’';
    });
  }

  // ------------------------------------------------ special days
  // A list like [{ month: 2, day: 3, kind: 'birthday', name: 'Ann' }] (the
  // app loads it from the optional, private data/special-days.js). A match
  // puts a greeting on the clock and its own verses at the top of each hour.

  var BIRTHDAY_VERSES = ['Numbers 6:24-26', 'Philippians 1:3', '3 John 1:2', 'Romans 15:13'];

  function ordinal(n) {
    var r = n % 100, s = ['th', 'st', 'nd', 'rd'];
    return n + (s[(r - 20) % 10] || s[r] || s[0]);
  }

  function specialsOn(list, date) {
    return (Array.isArray(list) ? list : []).filter(function (e) {
      return e && +e.month === date.getMonth() + 1 && +e.day === date.getDate();
    });
  }

  /** The line shown at the top of the clock: "Happy Birthday, Ann & Bob". */
  function greetingFor(entries, date) {
    var birthdays = [], parts = [];
    entries.forEach(function (e) {
      var name = String(e.name || '').trim();
      var age = e.age && +e.year ? date.getFullYear() - +e.year : 0;
      if (e.message) parts.push(String(e.message));
      else if (!e.kind || e.kind === 'birthday') birthdays.push({ name: name, age: age });
      else if (e.kind === 'anniversary') parts.push('Happy Anniversary' + (name ? ', ' + name : ''));
      else if (name) parts.push(name);
    });
    if (birthdays.length) {
      var one = birthdays.length === 1 && birthdays[0].age > 0;
      var names = birthdays.map(function (b) { return b.name; }).filter(Boolean).join(' & ');
      parts.unshift('Happy ' + (one ? ordinal(birthdays[0].age) + ' ' : '') + 'Birthday' + (names ? ', ' + names : ''));
    }
    return parts.join('  ·  ');
  }

  /** A small emoji either side of the greeting: the entry's own `emoji`, else by kind. */
  function greetingEmoji(entries) {
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      if (e.emoji) return String(e.emoji);
      if (e.emoji === '') continue;
      return e.kind === 'anniversary' ? '\uD83D\uDC9D' : '\uD83C\uDF89';   // gift heart, party popper
    }
    return '';
  }

  /** Verse references for the day: the entries' own, else blessings for a birthday. */
  function specialVerses(entries) {
    var out = [];
    entries.forEach(function (e) {
      var v = e.verses || e.verse;
      if (typeof v === 'string') v = v.split(/\n|;/);
      (v || []).forEach(function (r) { r = String(r).trim(); if (r && out.indexOf(r) < 0) out.push(r); });
    });
    if (!out.length && entries.some(function (e) { return !e.kind || e.kind === 'birthday'; })) out = BIRTHDAY_VERSES.slice();
    return out;
  }


  // ------------------------------------------------ room light
  // Decides "dim room" from ambient-light readings (lux) without flickering:
  // the middle value over the last 10 seconds, two thresholds (so it does not
  // chatter near one), and at least 15 seconds between changes.

  function LightTracker(opts) {
    opts = opts || {};
    this.windowMs = opts.windowMs || 10000;
    this.darkBelow = opts.darkBelow || 12;       // lux: below this the room is dim
    this.lightAbove = opts.lightAbove || 35;     // lux: above this it is bright again
    this.holdMs = opts.holdMs === undefined ? 15000 : opts.holdMs;
    this.samples = [];
    this.dark = null;                            // null until there are readings
    this.lux = null;                             // the smoothed value
    this.changedAt = 0;
  }

  /** Add a reading taken at time t (ms). Returns true when it is dim, false when bright, null if unknown. */
  LightTracker.prototype.add = function (lux, t) {
    if (!(lux >= 0)) return this.dark;
    var cut = t - this.windowMs;
    this.samples.push({ lux: lux, t: t });
    while (this.samples.length && this.samples[0].t < cut) this.samples.shift();
    if (this.samples.length < 3) return this.dark;
    var v = this.samples.map(function (x) { return x.lux; }).sort(function (a, b) { return a - b; });
    var mid = v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2;
    this.lux = mid;
    if (this.dark === null) { this.dark = mid < (this.darkBelow + this.lightAbove) / 2; this.changedAt = t; }
    else if (t - this.changedAt >= this.holdMs) {
      if (this.dark && mid > this.lightAbove) { this.dark = false; this.changedAt = t; }
      else if (!this.dark && mid < this.darkBelow) { this.dark = true; this.changedAt = t; }
    }
    return this.dark;
  };

  // ---------------------------------------------- NKJV file reader
  // Every format reader produces raw records { book, c, v, text }; book is
  // whatever the file uses (name, abbreviation, USFM id or number). Books are
  // resolved at the end, when we can tell how numbered books are counted.

  function readJSON(text, out) {
    var data = JSON.parse(text);
    var BOOK_KEYS = ['book', 'book_name', 'bookname', 'book_id', 'bookid', 'b', 'abbrev', 'abbreviation', 'osis', 'usfm'];
    var CH_KEYS = ['chapter', 'chapter_number', 'chapternumber', 'ch', 'c'];
    var V_KEYS = ['verse', 'verse_number', 'versenumber', 'vs', 'v'];
    var T_KEYS = ['text', 't', 'content', 'verse_text', 'versetext', 'value'];

    function pick(obj, keys, wantNumber) {
      var lower = {};
      Object.keys(obj).forEach(function (k) { lower[k.toLowerCase()] = k; });
      for (var i = 0; i < keys.length; i++) {
        var k = lower[keys[i]];
        if (k === undefined) continue;
        var val = obj[k];
        if (wantNumber && (typeof val === 'number' || /^\d+$/.test(String(val)))) return { key: k, val: +val };
        if (!wantNumber && (typeof val === 'string' || typeof val === 'number')) return { key: k, val: val };
      }
      return null;
    }

    function walk(node, ctx, depth) {
      if (depth > 12 || node === null || node === undefined) return;
      if (typeof node === 'string') {
        if (ctx.book !== undefined && ctx.c && ctx.v) out.push({ book: ctx.book, c: ctx.c, v: ctx.v, text: node });
        return;
      }
      if (Array.isArray(node)) {
        node.forEach(function (el, i) {
          var next = copy(ctx);
          if (ctx.book !== undefined && !ctx.c && (Array.isArray(el) || isChapterish(el))) next.c = i + 1;
          else if (ctx.c && !ctx.v && typeof el === 'string') next.v = i + 1;
          walk(el, next, depth + 1);
        });
        return;
      }
      if (typeof node !== 'object') return;
      var next = copy(ctx), used = {};
      var b = pick(node, BOOK_KEYS, false);
      var c = pick(node, CH_KEYS, true);
      var v = pick(node, V_KEYS, true);
      var t = pick(node, T_KEYS, false);
      if (!b) { var nm = pick(node, ['name'], false); if (nm && resolveBook(nm.val)) b = nm; }
      if (b && (c || !ctx.book || resolveBook(b.val))) { next.book = b.val; next.c = 0; next.v = 0; used[b.key] = 1; }
      if (c) { next.c = c.val; next.v = 0; used[c.key] = 1; }
      if (v) { next.v = v.val; used[v.key] = 1; }
      if (t && next.book !== undefined && next.c && next.v && typeof t.val === 'string') {
        out.push({ book: next.book, c: next.c, v: next.v, text: t.val });
        used[t.key] = 1;
      }
      Object.keys(node).forEach(function (k) {
        if (used[k]) return;
        var child = node[k], sub = copy(next);
        var ref = /^(.+?)\s+(\d+):(\d+)$/.exec(k);
        if (ref && typeof child === 'string') { out.push({ book: ref[1], c: +ref[2], v: +ref[3], text: child }); return; }
        if (sub.book === undefined && resolveBook(k)) { sub.book = k; sub.c = 0; sub.v = 0; }
        else if (sub.book !== undefined && !sub.c && /^\d+$/.test(k)) sub.c = +k;
        else if (sub.c && !sub.v && /^\d+$/.test(k)) sub.v = +k;
        walk(child, sub, depth + 1);
      });
    }
    function isChapterish(el) {
      return el && typeof el === 'object' && !Array.isArray(el) && !pick(el, BOOK_KEYS, false);
    }
    function copy(o) { return { book: o.book, c: o.c, v: o.v }; }
    walk(data, {}, 0);
  }

  function readXML(text, out) {
    if (typeof DOMParser === 'undefined') throw new Error('XML files need a browser to read');
    var doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('The XML file could not be read');
    var all = doc.getElementsByTagName('*');
    var i, el, name;

    function osisRef(id) {
      var m = /([^.\s]+)\.(\d+)\.(\d+)/.exec(String(id).split(/\s+/)[0]);
      return m ? { book: m[1], c: +m[2], v: +m[3] } : null;
    }
    var SKIP = /^(note|title|rdg|NOTE|gr|STYLE_NOTE|footnote|xref)$/;

    // OSIS, container form: <verse osisID="Matt.1.1">text</verse>
    var osisVerses = doc.getElementsByTagName('verse'), sawMilestone = false;
    for (i = 0; i < osisVerses.length; i++) {
      el = osisVerses[i];
      if (el.getAttribute('sID') || el.getAttribute('eID')) { sawMilestone = true; continue; }
      var r = el.getAttribute('osisID') && osisRef(el.getAttribute('osisID'));
      if (r) { r.text = textOf(el); out.push(r); }
    }
    // OSIS, milestone form: <verse sID=".." osisID="Matt.1.1"/>text<verse eID=".."/>
    if (sawMilestone) {
      var current = null, buf = [];
      (function rec(n) {
        for (var k = 0; k < n.childNodes.length; k++) {
          var ch = n.childNodes[k];
          if (ch.nodeType === 3) { if (current) buf.push(ch.nodeValue); continue; }
          if (ch.nodeType !== 1 || SKIP.test(ch.localName)) continue;
          if (ch.localName === 'verse' && ch.getAttribute('sID')) {
            current = osisRef(ch.getAttribute('osisID') || ch.getAttribute('sID')); buf = [];
          } else if (ch.localName === 'verse' && ch.getAttribute('eID')) {
            if (current) { current.text = buf.join(''); out.push(current); }
            current = null; buf = [];
          } else rec(ch);
        }
      })(doc.documentElement);
    }
    if (out.length) return;

    // Generic nested XML (Zefania, "Beblia" and similar):
    // <book name|number|bname|bnumber> <chapter number|cnumber> <verse number|vnumber>text
    function attr(e, names) {
      for (var j = 0; j < names.length; j++) { var a = e.getAttribute(names[j]); if (a) return a; }
      return null;
    }
    function textOf(e) {
      var parts = [];
      (function rec(n) {
        for (var k = 0; k < n.childNodes.length; k++) {
          var ch = n.childNodes[k];
          if (ch.nodeType === 3) parts.push(ch.nodeValue);
          else if (ch.nodeType === 1 && !/^(note|NOTE|gr|STYLE_NOTE|footnote|xref)$/.test(ch.localName)) rec(ch);
        }
      })(e);
      return parts.join('');
    }
    for (i = 0; i < all.length; i++) {
      el = all[i];
      if (!/^(verse|vers|v)$/i.test(el.localName)) continue;
      var vnum = attr(el, ['number', 'vnumber', 'n', 'id', 'num']);
      if (!vnum || !/^\d+$/.test(vnum)) continue;
      var ch = el.parentNode, bk = null, cnum = null;
      while (ch && ch.nodeType === 1) {
        if (!cnum && /^(chapter|c)$/i.test(ch.localName)) cnum = attr(ch, ['number', 'cnumber', 'n', 'id', 'num']);
        if (/^(book|biblebook|b)$/i.test(ch.localName)) { bk = attr(ch, ['bname', 'name', 'bsname', 'id', 'code', 'number', 'bnumber', 'n']); break; }
        ch = ch.parentNode;
      }
      if (bk && cnum && /^\d+$/.test(cnum)) out.push({ book: bk, c: +cnum, v: +vnum, text: textOf(el) });
    }
  }

  function readUSFM(text, out) {
    var book = null, c = 0;
    var pieces = text.split(/\\(id|c|v)\s+/);
    for (var i = 1; i < pieces.length; i += 2) {
      var tag = pieces[i], body = pieces[i + 1] || '';
      if (tag === 'id') { book = body.split(/\s/)[0]; c = 0; }
      else if (tag === 'c') { c = parseInt(body, 10) || 0; }
      else if (tag === 'v' && book && c) {
        var m = /^(\d+)(?:-\d+)?\s*([\s\S]*)$/.exec(body);
        if (!m) continue;
        var t = m[2]
          .replace(/\\f\s[\s\S]*?\\f\*/g, '').replace(/\\x\s[\s\S]*?\\x\*/g, '')
          .replace(/\\(s\d?|ms\d?|mr|r|d|sp)\s[^\n]*/g, '')
          .replace(/\\[a-z0-9]+\*?/g, ' ');
        out.push({ book: book, c: c, v: +m[1], text: t });
      }
    }
  }

  function splitCSVLine(line, delim) {
    var cells = [], cur = '', q = false;
    for (var i = 0; i < line.length; i++) {
      var ch = line[i];
      if (q) {
        if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
        else if (ch === '"') q = false;
        else cur += ch;
      } else if (ch === '"' && cur === '') q = true;
      else if (ch === delim) { cells.push(cur); cur = ''; }
      else cur += ch;
    }
    cells.push(cur);
    return cells;
  }

  function readLines(text, out) {
    var lines = text.split(/\r?\n/);
    var sample = lines.filter(function (l) { return l.trim(); }).slice(0, 20);
    var delim = null;
    [ '\t', ',', '|' ].some(function (d) {
      var ok = sample.filter(function (l) { return splitCSVLine(l, d).length >= 4; }).length;
      if (ok >= Math.max(2, sample.length * 0.6)) { delim = d; return true; }
      return false;
    });

    if (delim) {
      var cols = null, first = splitCSVLine(sample[0], delim).map(function (s) { return s.trim().toLowerCase(); });
      var hasHeader = first.some(function (h) { return /^(book|book_?name|b|chapter|c|verse|v|text|t)$/.test(h); });
      if (hasHeader) {
        cols = { b: -1, c: -1, v: -1, t: -1 };
        first.forEach(function (h, i) {
          if (cols.b < 0 && /^(book|book_?name|book_?id|b)$/.test(h)) cols.b = i;
          else if (cols.c < 0 && /^(chapter|c|ch)$/.test(h)) cols.c = i;
          else if (cols.v < 0 && /^(verse|v|vs)$/.test(h)) cols.v = i;
          else if (cols.t < 0 && /^(text|t|verse_?text|content)$/.test(h)) cols.t = i;
        });
      }
      var start = hasHeader ? lines.indexOf(sample[0]) + 1 : 0;
      for (var i = start; i < lines.length; i++) {
        if (!lines[i].trim()) continue;
        var cells = splitCSVLine(lines[i], delim);
        var rec = null;
        if (cols && cols.b >= 0 && cols.c >= 0 && cols.v >= 0 && cols.t >= 0) {
          rec = { book: cells[cols.b], c: +cells[cols.c], v: +cells[cols.v], text: cells[cols.t] };
        } else if (cells.length >= 5 && /^\d{7,8}$/.test(cells[0].trim())) {
          rec = { book: cells[1], c: +cells[2], v: +cells[3], text: cells.slice(4).join(delim) };
        } else if (cells.length >= 4 && /^\d+$/.test(cells[1].trim()) && /^\d+$/.test(cells[2].trim())) {
          rec = { book: cells[0], c: +cells[1], v: +cells[2], text: cells.slice(3).join(delim) };
        } else if (cells.length >= 2) {
          var m0 = /^(.+?)\s*(\d+)\s*[:.]\s*(\d+)$/.exec(cells[0].trim());
          if (m0) rec = { book: m0[1], c: +m0[2], v: +m0[3], text: cells.slice(1).join(delim) };
        }
        if (rec && rec.c && rec.v) out.push(rec);
      }
      if (out.length) return;
    }

    // Plain text: "John 3:16 For God..." or "JHN 3:16\tFor God..." or "[John 3:16] For God",
    // or a book/chapter heading followed by "16 For God..." lines.
    var REF = /^\s*[\[(]?\s*((?:[1-4]|I{1,3}|IV)?\s*[A-Za-z][A-Za-z .']*?)\.?\s*(\d+)\s*[:.]\s*(\d+)\s*[\])]?\s*[:\-–—.]?\s+(.+)$/;
    var HEAD = /^\s*((?:[1-4]|I{1,3}|IV)?\s*[A-Za-z][A-Za-z .']*?)\s+(?:chapter\s+)?(\d+)\s*$/i;
    var CHAP = /^\s*chapter\s+(\d+)\s*$/i;
    var VERSE = /^\s*(\d+)[\s.:)\]]+(\S.*)$/;
    var curBook = null, curCh = 0;
    for (var k = 0; k < lines.length; k++) {
      var line = lines[k];
      if (!line.trim()) continue;
      var m = REF.exec(line);
      if (m && resolveBook(m[1])) { out.push({ book: m[1], c: +m[2], v: +m[3], text: m[4] }); continue; }
      var h = HEAD.exec(line);
      if (h && resolveBook(h[1])) { curBook = h[1]; curCh = +h[2]; continue; }
      var cm = CHAP.exec(line);
      if (cm && curBook) { curCh = +cm[1]; continue; }
      if (resolveBook(line.trim())) { curBook = line.trim(); curCh = 0; continue; }
      var vm = VERSE.exec(line);
      if (vm && curBook && curCh) out.push({ book: curBook, c: curCh, v: +vm[1], text: vm[2] });
    }
  }

  /**
   * Read an NKJV (or any English) Bible file and keep only New Testament verses.
   * Returns { books: { MAT: [[v1, v2, ...], ...] }, verseCount, bookCount, skippedOT, unknownBooks, format }.
   */
  function parseBibleFile(text) {
    text = String(text).replace(/^﻿/, '');
    var trimmed = text.replace(/^\s+/, '');
    var raw = [], format;
    if (/^[\[{]/.test(trimmed)) { format = 'JSON'; readJSON(trimmed, raw); }
    else if (/^</.test(trimmed)) { format = 'XML'; readXML(trimmed, raw); }
    else if (/\\id\s+[A-Z0-9]{3}/.test(text) && /\\v\s+\d/.test(text)) { format = 'USFM'; readUSFM(text, raw); }
    else { format = 'text'; readLines(text, raw); }

    // Numbered books: 40-66 in a whole Bible, 1-27 in a New Testament on its own.
    var maxNum = 0;
    raw.forEach(function (r) { if (/^\d+$/.test(String(r.book).trim())) maxNum = Math.max(maxNum, +r.book); });
    var ntOnlyNumbers = maxNum > 0 && maxNum <= 27;

    var books = {}, unknown = {}, skippedOT = 0, count = 0, cache = {};
    raw.forEach(function (r) {
      var key = String(r.book).trim(), id = cache[key];
      if (id === undefined) {
        id = null;
        if (/^\d+$/.test(key)) {
          var n = +key;
          if (ntOnlyNumbers) id = NT_IDS[n - 1] || null;
          else if (n >= 40 && n <= 66) id = NT_IDS[n - 40];
          else if (n >= 1 && n <= 39) id = 'OT';
        } else {
          var hit = resolveBook(key);
          id = hit ? (hit.nt ? hit.id : 'OT') : null;
        }
        cache[key] = id;
      }
      if (id === 'OT') { skippedOT++; return; }
      if (!id) { unknown[key] = (unknown[key] || 0) + 1; return; }
      var c = +r.c, v = +r.v, t = cleanText(r.text);
      if (!c || !v || !t) return;
      var chapters = books[id] || (books[id] = []);
      var ch = chapters[c - 1] || (chapters[c - 1] = []);
      if (!ch[v - 1]) count++;
      ch[v - 1] = t;
    });
    Object.keys(books).forEach(function (id) {
      var chs = books[id];
      for (var i = 0; i < chs.length; i++) {
        if (!chs[i]) chs[i] = [];
        for (var j = 0; j < chs[i].length; j++) if (chs[i][j] === undefined) chs[i][j] = null;
      }
    });
    return {
      format: format,
      books: books,
      verseCount: count,
      bookCount: Object.keys(books).length,
      skippedOT: skippedOT,
      unknownBooks: Object.keys(unknown)
    };
  }

  // ------------------------------------------------- library and picker

  /**
   * translations: [{ key: 'LXX', label, books: [{id, name, extra, chapters}] }, ...]
   */
  function Library(translations) {
    this.translations = translations;
    this.byKey = {};
    var self = this;
    translations.forEach(function (tr) {
      var map = {};
      tr.books.forEach(function (b) { map[b.id] = b; });
      self.byKey[tr.key] = { tr: tr, map: map };
    });
    // index[h][m] = list of [translationKey, bookId, extra]
    this.index = [];
    for (var h = 0; h <= 24; h++) { this.index.push([]); for (var m = 0; m < 60; m++) this.index[h].push([]); }
    translations.forEach(function (tr) {
      tr.books.forEach(function (b) {
        for (var c = 1; c <= Math.min(24, b.chapters.length); c++) {
          var vs = b.chapters[c - 1];
          for (var v = 1; v <= Math.min(59, vs.length); v++) {
            if (vs[v - 1]) self.index[c][v].push([tr.key, b.id, !!b.extra]);
          }
        }
      });
    });
  }

  Library.prototype.getVerse = function (trKey, bookId, c, v) {
    var t = this.byKey[trKey];
    var b = t && t.map[bookId];
    var ch = b && b.chapters[c - 1];
    return (ch && ch[v - 1]) || null;
  };

  Library.prototype.bookName = function (trKey, bookId) {
    var t = this.byKey[trKey];
    return (t && t.map[bookId] && t.map[bookId].name) || bookId;
  };

  /** All verses whose chapter == hour and verse == minute. */
  Library.prototype.matches = function (hour, minute, opts) {
    opts = opts || {};
    if (hour < 1 || hour > 24 || minute < 1 || minute > 59) return [];
    var self = this;
    return this.index[hour][minute]
      .filter(function (e) { return opts.includeExtraBooks || !e[2]; })
      .map(function (e) {
        return { tr: e[0], book: e[1], c: hour, v: minute, text: self.getVerse(e[0], e[1], hour, minute) };
      });
  };

  // Very short fragments ("For the end, a Psalm of David,") and very long
  // lists read poorly on a clock; prefer verses of a comfortable length.
  var GOOD_MIN = 30, GOOD_MAX = 400;

  // Prefer verses that speak to the reader (prayer, comfort, promises, praise)
  // over measurements, lists, genealogies and battles. Lower-scoring verses are
  // still used when a minute has nothing better.
  var BOOK_WEIGHT = {};
  ('PSA PRO WIS SIR ISA MAT MRK LUK JHN ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS ' +
   '1PE 2PE 1JN 2JN 3JN JUD').split(' ').forEach(function (b) { BOOK_WEIGHT[b] = 3; });
  ('JOB ECC SOL LAM JER DEU TOB BAR HOS MIC HAB ZEP ZEC JOE ACT REV RUT').split(' ')
    .forEach(function (b) { BOOK_WEIGHT[b] = 1; });

  var WARM = new RegExp('\\b(god|lord|love[sd]?|loving|beloved|heart|soul|peace|hope|faith|faithful|trust|mercy|merciful|' +
    'grace|gracious|joy|rejoice|glad|comfort|strength|strong|refuge|shepherd|bless(ed|ing)?|pray(er|ed)?|praise|' +
    'save[sd]?|salvation|saviou?r|light|life|eternal|kind(ness)?|compassion|forgive|rest|fear not|do not fear|' +
    'be not afraid|do not be afraid|wisdom|righteous(ness)?|truth|good(ness)?|holy|spirit|christ|jesus|father|' +
    'children|help|deliver|keep|guide|shield|sing|thank|wait)\\b', 'gi');
  var PERSONAL = /\b(you|your|yours|thee|thou|thy|thine|me|my|i)\b/i;
  var COLD = new RegExp('\\b(cubits?|talents?|shekels?|sockets?|pillars?|bases|boards|curtains|bars|rings|' +
    'hundred|thousand|begat|begot|bore|sons of|daughters of|families|tribe|borders?|cities|villages|' +
    'slew|slain|smote|struck|killed|sword|blood|corpses?|burned|burnt|offering|sacrifices?|bulls?|rams?|' +
    'goats?|lambs|kids|fat|entrails|leprosy|unclean|camp|army|armies|chariots?|horsemen|captains?|' +
    'reigned|years old|month|wrath|destroy(ed)?|perish|plague|woe|wicked|drunk(en|ards?)?|harlots?|' +
    'adultery|whoredom|vomit|dung)\\b', 'gi');

  function countHits(re, s) { var m = s.match(re); return m ? m.length : 0; }

  /** How well a verse reads on its own. Higher is better; roughly -6..10. */
  function verseScore(x) {
    var t = x.raw || x.text || '';
    var s = BOOK_WEIGHT[x.book] || 0;
    // Prefer whole sentences over pieces cut from the middle of one.
    if (/^["“‘'(]*[a-z]/.test(t)) s -= 1;
    if (/[,;:—–-]["”’')]*$|[A-Za-z0-9]$/.test(t)) s -= 2;
    s += Math.min(4, countHits(WARM, t));
    if (PERSONAL.test(t)) s += 1;
    s -= Math.min(6, 2 * countHits(COLD, t));
    if (t.length < GOOD_MIN || t.length > GOOD_MAX) s -= 4;
    return s;
  }

  function hashString(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  /** Stable choice for a given day and minute, so a reload shows the same verse. */
  function choose(list, seedText) {
    if (!list.length) return null;
    return list[hashString(seedText) % list.length];
  }

  /** Parse "Psalm 22:1", "Numbers 6:24-26", "John 3:16". */
  function parseReference(s) {
    var m = /^\s*(.+?)\s*(\d+)\s*[:.]\s*(\d+)(?:\s*[-–]\s*(\d+))?\s*$/.exec(String(s));
    if (!m) return null;
    var hit = resolveBook(m[1]);
    if (!hit) return null;
    var v1 = +m[3], v2 = m[4] ? +m[4] : v1;
    if (v2 < v1 || v2 - v1 > 10) v2 = v1;
    return {
      tr: hit.nt ? 'NT' : 'LXX', book: hit.id, c: +m[2] + hit.chapterOffset, v: v1, vEnd: v2,
      label: m[1].trim(), displayC: +m[2]
    };
  }

  Library.prototype.resolveFavorite = function (refText) {
    var r = parseReference(refText);
    if (!r || !this.byKey[r.tr]) return null;
    var parts = [];
    for (var v = r.v; v <= r.vEnd; v++) {
      var t = this.getVerse(r.tr, r.book, r.c, v);
      if (!t) return null;
      parts.push(t);
    }
    return { tr: r.tr, book: r.book, c: r.c, v: r.v, vEnd: r.vEnd, text: parts.join(' '), favorite: true,
             name: r.book === 'EZR' && r.c > 10 && /^neh/i.test(r.label) ? 'Nehemiah' : null,
             displayC: r.displayC };
  };


  /** The verses around a picked one: [{ n, text, on }], `before`/`after` verses either side. */
  Library.prototype.context = function (verse, before, after) {
    var t = this.byKey[verse.tr], b = t && t.map[verse.book];
    var ch = b && b.chapters[verse.c - 1];
    if (!ch) return [];
    var first = verse.v, last = verse.vEnd || verse.v, out = [];
    for (var n = Math.max(1, first - before); n <= Math.min(ch.length, last + after); n++) {
      if (ch[n - 1]) out.push({ n: n, text: softVerse(ch[n - 1]), on: n >= first && n <= last });
    }
    return out;
  };

  /**
   * The verse for a moment. hour is the displayed hour (1-12 or 0-23).
   * Returns { tr, book, c, v, text, favorite } or null.
   */
  Library.prototype.pick = function (date, hour, minute, opts) {
    opts = opts || {};
    var dayKey = date.getFullYear() + '-' + (date.getMonth() + 1) + '-' + date.getDate();
    var seed = dayKey + ' ' + hour + ':' + minute;
    var all = this.matches(hour, minute, opts);
    // Choose among the best-reading verses for this minute (the top score and
    // one below it, so the same few don't repeat every day).
    var best = -Infinity;
    all.forEach(function (x) { x.score = verseScore(x); if (x.score > best) best = x.score; });
    var top = all.filter(function (x) { return x.score >= best - 1; });
    var self = this;
    var hit = choose(top, seed);
    if (!hit) {
      var favs = (opts.favorites || []).map(function (f) { return self.resolveFavorite(f); }).filter(Boolean);
      hit = choose(favs, seed + ' fav');
    }
    if (hit) { hit.raw = hit.text; hit.text = polishVerse(hit.text); }
    return hit;
  };

  var api = {
    NT_BOOKS: NT_BOOKS,
    NT_NAMES: NT_NAMES,
    OT_66: OT_66,
    normName: normName,
    resolveBook: resolveBook,
    cleanText: cleanText,
    parseBibleFile: parseBibleFile,
    parseReference: parseReference,
    Library: Library,
    hashString: hashString,
    verseScore: verseScore,
    polishVerse: polishVerse,
    softVerse: softVerse,
    specialsOn: specialsOn,
    greetingFor: greetingFor,
    LightTracker: LightTracker,
    greetingEmoji: greetingEmoji,
    specialVerses: specialVerses
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.VerseCore = api;
})(typeof window !== 'undefined' ? window : this);
