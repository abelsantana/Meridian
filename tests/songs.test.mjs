import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Library, readSong, preset, instruments } from '../songs.js';
import { composeSong } from '../compose.js';
import { classic, seeded, Store } from './helpers.mjs';
const KEY = Library.KEY,
  copy = x => structuredClone(x),
  v3 = JSON.parse(readFileSync(new URL('./fixtures/v3-saved.json', import.meta.url)));
const store = list => new Store({ [KEY]: typeof list === 'string' ? list : JSON.stringify(list) });

test('songs saved by the real V3 app load unchanged', () => {
  for (const raw of v3) {
    const { song, replaced } = readSong(raw);
    assert.equal(replaced, 0);
    assert.equal(song.title, raw.title);
    assert.deepEqual(song.home, raw.home);
    raw.parts.forEach((t, i) => {
      const { label, ...part } = t,
        { beat, octave, eachNote, ...got } = song.parts[i];
      part.notes = part.notes.map(n => ({
        ...n,
        level: 1,
        moved: 0,
        early: 0,
        rests: false,
        arp: null,
        octave: null,
        eachNote: false,
        part: null,
      }));
      assert.deepEqual(got, part);
    });
  }
});
test('round trip is exact', () => {
  const random = seeded(6);
  for (let k = 0; k < 500; k++) {
    const s = composeSong(random);
    assert.deepEqual(readSong(JSON.parse(JSON.stringify(s))).song, s);
  }
});
test('malformed values are rejected whole', () => {
  const bad = [
    s => delete s.parts,
    s => s.parts.pop(),
    s => (s.bpm = 0),
    s => (s.bpm = '78'),
    s => (s.home.scale = '__proto__'),
    s => (s.home = null),
    s => (s.parts[0].den = 0),
    s => (s.parts[1].num = 1.5),
    s => (s.parts[2].num = 320),
    s => (s.parts[0].level = 2),
    s => (s.parts[0].arp = '99'),
    s => (s.parts[0].arp = 'length'),
    s => (s.parts[0].notes[2].arp = 7),
    s => (s.parts[0].notes[2].n = 200),
    s => (s.parts[0].notes[2].period = 0),
    s => (s.parts[0].notes[2].phase = null),
    s => (s.parts[0].notes[2].voice = -1),
    s => (s.parts[0].notes[2].chance = 101),
    s => (s.parts[0].notes = null),
    s => (s.parts[0].notes[2].level = 2),
    s => (s.v = 99),
    s => (s.title = ''),
  ];
  for (const f of bad) {
    const s = copy(preset(0));
    s.parts[2].den = 40;
    f(s);
    assert.throws(() => readSong(s), Error, String(f));
  }
  for (const x of [null, 7, 'x', [], {}]) assert.throws(() => readSong(x));
});
test('unknown instruments fall back and older saves get defaults', () => {
  const s = copy(preset(0));
  s.parts[0].notes[0].voice = instruments.length + 5;
  delete s.parts[0].notes[1].chance;
  const r = readSong(s);
  assert.equal(r.replaced, 1);
  assert.equal(r.song.parts[0].notes[0].voice, 0);
  assert.equal(r.song.parts[0].notes[1].chance, 100);
});
test('one damaged entry leaves good songs usable and is preserved', () => {
  const good = preset(0),
    s = store([null, good, { title: 'Broken' }]),
    lib = new Library(s);
  assert.deepEqual(
    lib.list().map(x => !!x.why),
    [true, false, true],
  );
  lib.save(preset(1), 'Mine');
  const raw = JSON.parse(s.getItem(KEY));
  assert.equal(raw.length, 4);
  assert.equal(raw[1], null);
  assert.deepEqual(raw[3], { title: 'Broken' });
});
test('an unreadable list is set aside, never overwritten', () => {
  for (const text of ['{bad', 'null', '"x"', '{"a":1}']) {
    const s = store(text),
      lib = new Library(s);
    s.data[Library.RESCUE + 1] = 'older rescue';
    assert.deepEqual(lib.list(), []);
    assert.equal(lib.rescued, true);
    lib.save(preset(0), 'New');
    assert.equal(s.getItem(Library.RESCUE + 2), text);
    assert.equal(s.getItem(Library.RESCUE + 1), 'older rescue');
    assert.equal(lib.list().length, 1);
  }
  const s = store('{bad');
  s.full = true;
  assert.throws(() => new Library(s).list());
  assert.equal(s.getItem(KEY), '{bad', 'kept when there is no room to copy it');
});
test('titles stay unique; rename and delete touch one song', () => {
  const lib = new Library(new Store());
  lib.save(preset(0), 'A');
  assert.equal(lib.save(preset(1), 'A'), 'A (2)');
  lib.save(preset(2), 'B');
  let [b, , a] = lib.list();
  assert.equal(lib.rename(b.raw, 'A'), 'A (3)');
  assert.equal(lib.rename(a.raw, '  '), null);
  assert.equal(lib.remove(a.raw), true);
  assert.equal(lib.remove(a.raw), false);
  assert.deepEqual(
    lib.list().map(x => x.song.title),
    ['A (3)', 'A (2)'],
  );
});
test('backup and restore round trip, merge and refuse foreign files', () => {
  const from = new Library(new Store());
  from.save(preset(0), 'One');
  from.save(preset(1), 'Two');
  const text = from.backup(preset(2));
  const to = new Library(new Store());
  assert.deepEqual(to.restore(text), { added: 2, already: 0, unreadable: 0 });
  assert.deepEqual(to.raw(), from.raw());
  assert.deepEqual(to.restore(text), { added: 0, already: 2, unreadable: 0 });
  const mixed = JSON.parse(text);
  mixed.songs.push({ title: 'bad' });
  mixed.songs[0].bpm = 90;
  assert.deepEqual(to.restore(JSON.stringify(mixed)), { added: 1, already: 1, unreadable: 1 });
  assert.equal(to.list()[0].song.title, 'Two (2)');
  for (const bad of [
    'nope',
    '{}',
    '{"app":"Other","songs":[]}',
    '{"app":"Meridian","format":2,"songs":[]}',
  ])
    assert.throws(() => to.restore(bad));
  assert.equal(to.raw().length, 3);
});
test('the beat is found in older songs saved mid-play', () => {
  for (let i = 0; i < 3; i++)
    for (const moved of [0, 0.3, 1.77, 40.6]) {
      const s = classic(i);
      delete s.beat;
      for (const t of s.parts) {
        delete t.beat;
        for (const p of t.notes) p.phase = (p.phase + moved / p.period) % 1;
      }
      const { song } = readSong(s);
      for (const b of [song.beat, ...song.parts.map(t => t.beat)]) {
        const d = Math.abs(((b - moved) % 1) + 1) % 1;
        assert.ok(Math.min(d, 1 - d) < 0.04, song.title + ' ' + moved + ' → ' + b);
      }
    }
});
test('main page stars keep their order, survive backup and never duplicate songs', () => {
  const lib = new Library(new Store());
  for (const [i, n] of [
    [0, 'A'],
    [1, 'B'],
    [2, 'C'],
  ])
    lib.save(preset(i), n);
  const before = lib.backup();
  const raw = n => lib.raw().find(s => s.title === n),
    order = l =>
      l
        .raw()
        .filter(s => s.main)
        .sort((a, b) => a.main - b.main)
        .map(s => s.title);
  lib.feature(raw('C'), true);
  lib.feature(raw('A'), true);
  assert.deepEqual(order(lib), ['C', 'A']);
  lib.feature(raw('C'), false);
  lib.feature(raw('C'), true);
  assert.deepEqual(order(lib), ['A', 'C']);
  assert.deepEqual(lib.restore(before), { added: 0, already: 3, unreadable: 0 });
  const other = new Library(new Store());
  other.restore(lib.backup());
  assert.deepEqual(order(other), ['A', 'C']);
});
test('restoring again, or after a rename, never duplicates a song', () => {
  const from = new Library(new Store());
  from.save(preset(0), 'X');
  const file = from.backup();
  const to = new Library(new Store());
  to.save(preset(1), 'X');
  assert.deepEqual(to.restore(file), { added: 1, already: 0, unreadable: 0 });
  for (let i = 0; i < 3; i++)
    assert.deepEqual(to.restore(file), { added: 0, already: 1, unreadable: 0 });
  assert.deepEqual(
    to.raw().map(s => s.title),
    ['X (2)', 'X'],
  );
  from.rename(from.raw()[0], 'New name');
  assert.deepEqual(from.restore(file), { added: 0, already: 1, unreadable: 0 });
  const twice = JSON.parse(file);
  twice.songs.push(twice.songs[0]);
  const empty = new Library(new Store());
  assert.deepEqual(empty.restore(JSON.stringify(twice)), { added: 1, already: 1, unreadable: 0 });
});
test('deliberate copies and different arrangements all come back', () => {
  const from = new Library(new Store());
  from.save(preset(0), 'Song');
  from.save(preset(0), 'Copy');
  const other = copy(preset(0));
  other.parts[0].notes[0].n++;
  from.save(other, 'Song');
  const to = new Library(new Store());
  assert.equal(to.restore(from.backup()).added, 3);
  assert.deepEqual(to.raw(), from.raw());
  to.remove(to.raw().find(s => s.title === 'Copy'));
  assert.equal(to.restore(from.backup()).added, 1);
  assert.equal(to.raw().length, 3);
});
test('an unsaved mix in a backup can be recovered, once', () => {
  const mix = copy(preset(2));
  mix.parts[0].notes[0].n++;
  const from = new Library(new Store()),
    to = new Library(new Store());
  const file = from.backup(mix, true);
  assert.deepEqual(to.restore(file), { added: 0, already: 0, unreadable: 0 });
  const found = to.openMix(file);
  assert.equal(found.parts[0].notes[0].n, mix.parts[0].notes[0].n);
  to.save(found, 'Recovered');
  assert.equal(to.openMix(file), null);
  assert.equal(to.openMix(from.backup(mix, false)), null, 'nothing unsaved');
  assert.equal(to.openMix(from.backup({ title: 'bad' }, true)), null);
  const older = JSON.parse(from.backup(preset(1)));
  delete older.unsaved;
  assert.ok(to.openMix(JSON.stringify(older)), 'older backups do not say, so ask');
});
test('a song keeps its character, and odd values fall back', () => {
  const song = composeSong(seeded(9)),
    strange = {
      ...song,
      daring: 7,
      phrase: 3,
      answers: 'yes',
      chords: { loop: [{ step: 40 }], bars: 2 },
    },
    read = readSong(strange).song;
  assert.deepEqual([read.daring, read.phrase, read.answers, read.chords], [0, 2, false, null]);
  const chords = { loop: [{ step: 0 }, { jump: -2 }], bars: 4, blur: true };
  assert.deepEqual(readSong({ ...song, chords }).song.chords, chords);
});
