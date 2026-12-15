// Run with: node tests/core.test.js
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const Core = require('../web/js/core.js');

const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../web/data/brenton-ot.js'), 'utf8'), sandbox);
const LXX = sandbox.window.BRENTON_DATA;

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('ok   ' + name); }
  catch (e) { console.log('FAIL ' + name + '\n     ' + e.message); process.exitCode = 1; }
}

// A small fake "NKJV" with recognisable placeholder text (no real NKJV text in tests).
const SAMPLE = [
  ['MAT', 'Matthew', 1, 1, 'Placeholder Matthew one one.'],
  ['JHN', 'John', 3, 16, 'Placeholder John three sixteen.'],
  ['JHN', 'John', 3, 17, 'Placeholder John three seventeen.'],
  ['1JN', '1 John', 4, 8, 'Placeholder First John four eight.'],
  ['REV', 'Revelation', 22, 21, 'Placeholder Revelation last verse.'],
];
const ntNumber = id => Core.NT_BOOKS.findIndex(b => b[0] === id) + 40;

function expectSample(result, label) {
  assert.strictEqual(result.verseCount, SAMPLE.length, `${label}: verse count ${result.verseCount}`);
  for (const [id, , c, v, t] of SAMPLE) {
    assert.strictEqual(result.books[id] && result.books[id][c - 1][v - 1], t, `${label}: ${id} ${c}:${v}`);
  }
}

test('Brenton data: Septuagint Psalm numbering', () => {
  const lib = new Core.Library([{ key: 'LXX', books: LXX.books }]);
  assert.match(lib.getVerse('LXX', 'PSA', 22, 1), /tends me as a shepherd/);
  assert.match(lib.getVerse('LXX', 'PSA', 50, 3), /Have mercy upon me, O God/);
  assert.ok(lib.getVerse('LXX', 'PSA', 151, 1), 'Psalm 151 present');
  assert.strictEqual(LXX.books.find(b => b.id === 'PSA').chapters[8].length, 39, 'Ps 9 has 39 verses');
});

test('Every 12-hour minute has a Septuagint match except 12:54-12:59', () => {
  const lib = new Core.Library([{ key: 'LXX', books: LXX.books }]);
  const empty = [];
  let least = Infinity;
  for (let h = 1; h <= 12; h++) for (let m = 1; m <= 59; m++) {
    const n = lib.matches(h, m).length;
    if (!n) empty.push(`${h}:${m}`);
    least = Math.min(least, n);
  }
  // No Septuagint chapter 12 (outside the extra books) reaches verse 54; favorites cover these.
  assert.deepStrictEqual(empty, ['12:54', '12:55', '12:56', '12:57', '12:58', '12:59']);
  console.log(`     (fewest candidates for any minute: ${least})`);
});

test('Minute :00 and hour 0 fall back to a favorite', () => {
  const lib = new Core.Library([{ key: 'LXX', books: LXX.books }]);
  const d = new Date(2026, 11, 6);
  const a = lib.pick(d, 3, 0, { favorites: ['Psalm 22:1'] });
  assert.ok(a.favorite && a.book === 'PSA' && a.c === 22 && a.v === 1);
  const b = lib.pick(d, 0, 15, { favorites: ['Psalm 22:1'] });
  assert.ok(b.favorite);
});

test('Pick matches the time and is stable for the same minute', () => {
  const lib = new Core.Library([{ key: 'LXX', books: LXX.books }]);
  const d = new Date(2026, 11, 6);
  const a = lib.pick(d, 3, 16, {}), b = lib.pick(d, 3, 16, {});
  assert.strictEqual(a.c, 3); assert.strictEqual(a.v, 16);
  assert.deepStrictEqual(a, b);
  assert.ok(!a.favorite);
});

test('Picks prefer verses that read well on their own', () => {
  const lib = new Core.Library([{ key: 'LXX', books: LXX.books }]);
  const warm = { book: 'PSA', text: 'The Lord is my refuge and my strength; I will trust in him.' };
  const cold = { book: '1KI', text: 'And the bases were ten cubits, and the sockets of brass, a hundred talents.' };
  assert.ok(Core.verseScore(warm) > Core.verseScore(cold));
  // Across a day, the pick is never worse than the best candidate by more than one point.
  const d = new Date(2026, 11, 6);
  for (let h = 1; h <= 12; h++) for (let m = 1; m <= 59; m++) {
    const all = lib.matches(h, m);
    if (!all.length) continue;
    const best = Math.max(...all.map(Core.verseScore));
    assert.ok(Core.verseScore(lib.pick(d, h, m, {})) >= best - 1, `${h}:${m}`);
  }
});

test('Verse text is tidied for display', () => {
  const P = Core.polishVerse;
  // Quote begun in this verse and continued in the next: closed at the end.
  assert.strictEqual(P('He said, "Placeholder words,'), 'He said, “Placeholder words…”');
  // Quote begun in an earlier verse: opened at the start.
  assert.strictEqual(P('placeholder ending words."'), '“Placeholder ending words.”');
  // Loose space after an opening quote, and bracketed supplied words.
  assert.strictEqual(P('" Placeholder [is] here.'), '“Placeholder is here.”');
  // Mid-sentence start is capitalised; comma, colon or no ending becomes "…".
  assert.strictEqual(P('and placeholder text:'), 'And placeholder text…');
  assert.strictEqual(P('placeholder text'), 'Placeholder text…');
  assert.strictEqual(P('Placeholder text -- more'), 'Placeholder text—more…');
  // Nested quotes, spaced closing marks, apostrophes.
  assert.strictEqual(P('He said, "It is written, \'Placeholder.\' "'), 'He said, “It is written, ‘Placeholder.’”');
  assert.strictEqual(P("The brothers' placeholder isn't here."), 'The brothers’ placeholder isn’t here.');
  assert.strictEqual(P('"Placeholder words." \' "'), '“Placeholder words.”');
  // Text that is already whole is left alone apart from curly quotes.
  assert.strictEqual(P('Placeholder, "quoted."'), 'Placeholder, “quoted.”');
});

test('Every Septuagint verse tidies to balanced quotes and a proper ending', () => {
  for (const b of LXX.books) b.chapters.forEach((ch, ci) => ch.forEach((t, vi) => {
    if (!t) return;
    const p = Core.polishVerse(t), at = `${b.id} ${ci + 1}:${vi + 1}`;
    assert.ok(/[.!?…][”’)]*$/.test(p), `${at} ends badly: ${p}`);
    assert.ok(!/^[“‘(]*[a-z]/.test(p), `${at} starts lower case: ${p}`);
    assert.ok(!/["'[\]]|[“‘] /.test(p), `${at} has a stray mark: ${p}`);
    assert.strictEqual((p.match(/“/g) || []).length, (p.match(/”/g) || []).length, `${at}: ${p}`);
  }));
});

test('Picks prefer whole sentences and come out tidied', () => {
  const lib = new Core.Library([{ key: 'LXX', books: LXX.books }]);
  assert.ok(Core.verseScore({ book: 'PSA', text: 'The Lord is my placeholder for this test.' }) >
            Core.verseScore({ book: 'PSA', text: 'and the Lord is my placeholder for this test,' }));
  const x = lib.pick(new Date(2026, 11, 6), 3, 16, {});
  assert.strictEqual(x.text, Core.polishVerse(x.raw));
});


test('Special days: greeting, verses and matching', () => {
  const list = [
    { kind: 'birthday', name: 'Ann', month: 2, day: 3, year: 1975 },
    { kind: 'birthday', name: 'Ben', month: 2, day: 3, year: 1990, age: true },
    { kind: 'anniversary', name: 'Ann & Ben', month: 6, day: 21 },
    { message: 'Merry Christmas', month: 12, day: 25, verses: ['Luke 2:11', 'John 3:16'] },
  ];
  const on = (m, d) => Core.specialsOn(list, new Date(2027, m - 1, d));
  assert.strictEqual(on(2, 4).length, 0);
  assert.strictEqual(Core.greetingFor(on(2, 3), new Date(2027, 1, 3)), 'Happy Birthday, Ann & Ben');
  assert.strictEqual(Core.greetingFor([list[1]], new Date(2027, 1, 3)), 'Happy 37th Birthday, Ben');
  assert.strictEqual(Core.greetingFor(on(6, 21), new Date(2027, 5, 21)), 'Happy Anniversary, Ann & Ben');
  assert.strictEqual(Core.greetingFor(on(12, 25), new Date(2027, 11, 25)), 'Merry Christmas');
  assert.strictEqual(Core.greetingEmoji(on(2, 3)), '\uD83C\uDF89');
  assert.strictEqual(Core.greetingEmoji(on(6, 21)), '\uD83D\uDC9D');
  assert.strictEqual(Core.greetingEmoji([{ emoji: '' }, { emoji: 'X' }]), 'X');
  assert.deepStrictEqual(Core.specialVerses(on(12, 25)), ['Luke 2:11', 'John 3:16']);
  const blessings = Core.specialVerses(on(2, 3));
  assert.ok(blessings.length >= 3);
  assert.deepStrictEqual(Core.specialsOn(undefined, new Date()), []);
  // The built-in blessings all exist in the bundled King James text.
  const kjv = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../web/data/kjv-nt.js'), 'utf8'), kjv);
  const nt = kjv.window.NT_BUILTIN.KJV.books;
  const lib = new Core.Library([{ key: 'NT', books: Core.NT_BOOKS.filter(b => nt[b[0]])
    .map(b => ({ id: b[0], name: b[1], extra: false, chapters: nt[b[0]] })) }, { key: 'LXX', books: LXX.books }]);
  blessings.forEach(r => assert.ok(lib.resolveFavorite(r), r + ' resolves'));
});

test('Read-around returns neighbouring verses and a saved favorite resolves', () => {
  const lib = new Core.Library([{ key: 'LXX', books: LXX.books }]);
  const hit = lib.pick(new Date(2027, 0, 5), 5, 7, {});
  const rows = lib.context(hit, 3, 3);
  assert.ok(rows.length >= 2 && rows.some(r => r.on));
  assert.ok(rows.every((r, i) => !i || r.n === rows[i - 1].n + 1));
  assert.ok(!/\[|\]/.test(rows.map(r => r.text).join(' ')));
  const ref = lib.bookName('LXX', hit.book) + ' ' + hit.c + ':' + hit.v;
  assert.ok(lib.resolveFavorite(ref), 'saved reference resolves: ' + ref);
});

test('Room light: smoothed, with two thresholds and a hold time', () => {
  const L = new Core.LightTracker();
  let t = 0, r;
  const feed = (lux, secs) => { for (let i = 0; i < secs / 2; i++) { t += 2000; r = L.add(lux, t); } return r; };
  assert.strictEqual(L.add(3, 0), null, 'unknown until a few readings');
  assert.strictEqual(feed(2, 10), true, 'dim room');
  assert.strictEqual(feed(20, 120), true, 'between the thresholds stays as it was');
  assert.strictEqual(feed(300, 60), false, 'bright room');
  assert.strictEqual(feed(20, 120), false, 'between the thresholds stays bright');
  // One bright flash in a dim room (a hallway light) does not flip it.
  const M = new Core.LightTracker(); t = 0;
  for (let i = 0; i < 30; i++) { t += 2000; M.add(i === 15 ? 500 : 3, t); }
  assert.strictEqual(M.dark, true);
  // Changes are at least 15 seconds apart.
  const H = new Core.LightTracker(); t = 0;
  for (let i = 0; i < 4; i++) { t += 2000; H.add(2, t); }
  for (let i = 0; i < 3; i++) { t += 2000; H.add(500, t); }
  assert.strictEqual(H.dark, true, 'still inside the hold time');
  for (let i = 0; i < 10; i++) { t += 2000; H.add(500, t); }
  assert.strictEqual(H.dark, false);
  assert.strictEqual(new Core.LightTracker().add(-1, 0), null);
});

test('Music shuffle: every track once per round, and back walks the same order', () => {
  const { Playlist } = require('../web/js/music.js');
  const p = new Playlist(7);
  const first = [...Array(7)].map(() => p.next());
  assert.strictEqual(new Set(first).size, 7);
  const second = [...Array(7)].map(() => p.next());
  assert.strictEqual(new Set(second).size, 7);
  assert.notStrictEqual(second[0], first[6], 'no immediate repeat between rounds');
  assert.strictEqual(p.previous(), second[5]);
  assert.strictEqual(p.next(), second[6]);
  assert.strictEqual(new Playlist(0).next(), -1);
  const one = new Playlist(1);
  assert.deepStrictEqual([one.next(), one.next(), one.previous()], [0, 0, 0]);
});

test('Extra books are excluded unless enabled', () => {
  const lib = new Core.Library([{ key: 'LXX', books: LXX.books }]);
  const ids = lib.matches(1, 5).map(x => x.book);
  assert.ok(!ids.includes('PRM') && !ids.includes('4MA'));
  assert.ok(lib.matches(1, 5, { includeExtraBooks: true }).some(x => x.book === 'PRM'));
});

test('Favorites resolve, including ranges and Nehemiah inside Ezra-Nehemiah', () => {
  const lib = new Core.Library([{ key: 'LXX', books: LXX.books }]);
  const r = lib.resolveFavorite('Numbers 6:24-26');
  assert.match(r.text, /bless thee.*shine.*peace/);
  const neh = lib.resolveFavorite('Nehemiah 8:10');
  assert.strictEqual(neh.c, 18); assert.strictEqual(neh.name, 'Nehemiah'); assert.strictEqual(neh.displayC, 8);
  assert.ok(lib.resolveFavorite('Ps 118:105'));
  assert.strictEqual(lib.resolveFavorite('John 3:16'), null, 'NT favorite needs a New Testament');
  const appFavs = fs.readFileSync(path.join(__dirname, '../web/js/app.js'), 'utf8')
    .match(/DEFAULT_FAVORITES = \[([\s\S]*?)\]/)[1].match(/'[^']+'/g).map(s => s.slice(1, -1));
  const missingOT = appFavs.filter(f => Core.parseReference(f).tr === 'LXX' && !lib.resolveFavorite(f));
  assert.deepStrictEqual(missingOT, []);
});

test('Book names: common spellings resolve', () => {
  const cases = { 'I John': '1JN', '1 Jn': '1JN', 'First John': '1JN', 'Saint Matthew': 'MAT',
    'The Gospel According to St. John': 'JHN', 'Revelation of John': 'REV', 'Phil': 'PHP',
    'Song of Solomon': 'SOL', 'Psalms': 'PSA', 'II Kings': '2KI', 'Jas': 'JAS', 'PHM': 'PHM',
    'The First Epistle of Paul the Apostle to the Corinthians': '1CO' };
  for (const [name, id] of Object.entries(cases)) assert.strictEqual((Core.resolveBook(name) || {}).id, id, name);
});

test('NKJV reader: verse-per-line ("JHN 3:16 text")', () => {
  expectSample(Core.parseBibleFile(SAMPLE.map(s => `${s[0]} ${s[2]}:${s[3]} ${s[4]}`).join('\n')), 'vpl');
});
test('NKJV reader: "John 3:16<TAB>text" with OT lines skipped', () => {
  const txt = 'Genesis 1:1\tIn the beginning.\n' + SAMPLE.map(s => `${s[1]} ${s[2]}:${s[3]}\t${s[4]}`).join('\r\n');
  const r = Core.parseBibleFile('﻿' + txt);
  expectSample(r, 'tab'); assert.strictEqual(r.skippedOT, 1);
});
test('NKJV reader: CSV with header', () => {
  expectSample(Core.parseBibleFile('Book,Chapter,Verse,Text\n' +
    SAMPLE.map(s => `${s[1]},${s[2]},${s[3]},"${s[4]}"`).join('\n')), 'csv');
});
test('NKJV reader: numbered CSV (id,b,c,v,t)', () => {
  expectSample(Core.parseBibleFile('id,b,c,v,t\n' + SAMPLE.map(s => {
    const b = ntNumber(s[0]);
    return `${b}${String(s[2]).padStart(3, '0')}${String(s[3]).padStart(3, '0')},${b},${s[2]},${s[3]},"${s[4]}"`;
  }).join('\n')), 'numbered csv');
});
test('NKJV reader: JSON array of verse objects', () => {
  expectSample(Core.parseBibleFile(JSON.stringify(SAMPLE.map(s => ({ book_name: s[1], chapter: s[2], verse: s[3], text: s[4] })))), 'json array');
});
test('NKJV reader: nested JSON { book: { chapter: { verse: text } } }', () => {
  const o = {};
  for (const s of SAMPLE) ((o[s[1]] = o[s[1]] || {})[s[2]] = o[s[1]][s[2]] || {})[s[3]] = s[4];
  expectSample(Core.parseBibleFile(JSON.stringify({ translation: 'NKJV', books: o })), 'nested json');
});
test('NKJV reader: JSON books with chapters as arrays of strings', () => {
  const byBook = {};
  for (const s of SAMPLE) {
    const b = byBook[s[0]] = byBook[s[0]] || { abbrev: s[0], chapters: [] };
    while (b.chapters.length < s[2]) b.chapters.push([]);
    const ch = b.chapters[s[2] - 1];
    while (ch.length < s[3]) ch.push('');
    ch[s[3] - 1] = s[4];
  }
  const r = Core.parseBibleFile(JSON.stringify(Object.values(byBook)));
  expectSample(r, 'array json');
});
test('NKJV reader: USFM', () => {
  const books = {};
  for (const s of SAMPLE) (books[s[0]] = books[s[0]] || []).push(s);
  const usfm = Object.entries(books).map(([id, vs]) => `\\id ${id} NKJV\n\\h ${vs[0][1]}\n` +
    vs.map(s => `\\c ${s[2]}\n\\p\n\\v ${s[3]} ${s[4]}\\f + \\ft a note\\f*`).join('\n')).join('\n');
  expectSample(Core.parseBibleFile(usfm), 'usfm');
});
test('NKJV reader: headings then numbered verses', () => {
  const txt = SAMPLE.map(s => `${s[1]} ${s[2]}\n${s[3]} ${s[4]}`).join('\n\n');
  expectSample(Core.parseBibleFile(txt), 'headings');
});

console.log(`\n${passed} passed${process.exitCode ? ', some FAILED' : ''}`);
