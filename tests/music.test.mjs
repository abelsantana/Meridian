import test from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../core.js';
import * as move from '../movement.js';
import {
  preset,
  titles,
  readSong,
  isDrum,
  isPad,
  instruments,
  jobOf,
  lowVoices,
  roleOf,
} from '../songs.js';
import { ROOM, busiest } from '../balance.js';
import { Form } from '../form.js';
import * as h from '../harmony.js';
import { Engine } from '../audio.js';
import { composeSong } from '../compose.js';
import { Decks, groups, slow } from '../decks.js';
import { gapIn } from '../pads.js';
import { along, stretch } from '../steer.js';
import { scene, scenes, piece, wide } from '../words.js';
import { Namer, jars, plural } from '../names.js';
import { seeded, toTracks } from './helpers.mjs';
const names = (root, scale) =>
  m
    .pitchSet({ root, scale })
    .map(n => m.pitchName(n, { root, scale }))
    .join(' ');
const chord = (n, root, scale) =>
  [0, ...m.triad(n, { root, scale })].map(s => m.noteName(n + s, { root, scale })).join(' ');
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9 * Math.abs(b), a + ' ≠ ' + b);

test('tuning is equal tempered from A4 = 440 Hz', () => {
  assert.equal(m.frequency(69), 440);
  assert.equal(m.frequency(81), 880);
  near(m.frequency(60), 261.6255653005986);
  for (let n = m.LOW; n < m.HIGH; n++) near(m.frequency(n + 1) / m.frequency(n), 2 ** (1 / 12));
});
test('scale tables match their interval patterns', () => {
  const gaps = s => s.map((x, i) => (s[i + 1] ?? 12) - x).join('');
  assert.deepEqual(Object.fromEntries(Object.entries(m.scales).map(([k, s]) => [k, gaps(s)])), {
    Major: '2212221',
    'Natural minor': '2122122',
    'Major pentatonic': '22323',
    'Minor pentatonic': '32232',
    Blues: '321132',
    Dorian: '2122212',
    'Harmonic minor': '2122131',
    Chromatic: '111111111111',
  });
});
test('seven-note scales build diatonic triads', () => {
  assert.deepEqual(
    [60, 62, 64, 65, 67, 69, 71].map(n => chord(n, 0, 'Major')),
    ['C4 E4 G4', 'D4 F4 A4', 'E4 G4 B4', 'F4 A4 C5', 'G4 B4 D5', 'A4 C5 E5', 'B4 D5 F5'],
  );
  assert.equal(chord(62, 0, 'Natural minor'), 'D4 F4 A♭4');
  assert.equal(chord(63, 0, 'Harmonic minor'), 'E♭4 G4 B4');
  assert.equal(chord(68, 0, 'Harmonic minor'), 'A♭4 C5 E♭5');
  assert.equal(chord(71, 0, 'Harmonic minor'), 'B4 D5 F5');
  for (const scale of ['Major', 'Natural minor', 'Dorian', 'Harmonic minor'])
    for (let root = 0; root < 12; root++)
      for (const d of m.scales[scale]) {
        const [third, fifth] = m.triad(60 + root + d, { root, scale });
        assert.ok(
          [3, 4].includes(third) && [3, 4].includes(fifth - third),
          scale + ' ' + root + ' ' + d,
        );
      }
});
test('other scales and outside roots use the nearest scale tones above', () => {
  for (const scale in m.scales)
    for (let root = 0; root < 12; root++)
      for (let n = 60; n < 72; n++) {
        const set = m.pitchSet({ root, scale });
        for (const s of m.triad(n, { root, scale })) assert.ok(set.includes((n + s) % 12));
      }
  assert.deepEqual(m.triad(60, { root: 0, scale: 'Major pentatonic' }), [4, 7]);
  assert.deepEqual(m.triad(60, { root: 0, scale: 'Blues' }), [3, 7]);
  assert.deepEqual(m.triad(60, { root: 0, scale: 'Chromatic' }), [3, 7]);
  assert.deepEqual(
    m.triad(61, { root: 0, scale: 'Major' }),
    [3, 8],
    'an outside C♯ keeps its root and takes E and A',
  );
});
test('arpeggio orders use the four tones of the chord', () => {
  const planet = { n: 60, voice: 0, track: { root: 0, scale: 'Major', octave: 0 } },
    run = (arp, more) =>
      move
        .phrase({ ...planet, ...more, arp: String(move.arps.findIndex(a => a[0] === arp)) })
        .map(step => step.pitches.map(n => [60, 64, 67, 72].indexOf(n)).join('+'))
        .join(' ');
  for (const [name, order] of [
    ['Off', '0'],
    ['Up', '0 1 2 3'],
    ['Down', '3 2 1 0'],
    ['Up & down', '0 1 2 1'],
    ['Outside-in', '0 3 1 2'],
    ['Inside-out', '1 2 0 3'],
    ['Dyad pairs', '0+2 1+3'],
    ['Top anchor', '3 0 3 1 3 2'],
    ['Root anchor', '0 1 0 2 0 3'],
    ['Odd cell (3)', '1 2 0'],
    ['Odd cell (5)', '1 2 0 3 1'],
  ])
    assert.equal(run(name), order, name);
  for (const voice of [18, 19]) assert.equal(run('Root anchor', { voice }), '0 2 0 3');
});
test('each instrument has a default arpeggio', () => {
  const track = { root: 0, scale: 'Major', octave: 0, arp: move.INSTRUMENT_ARP },
    show = name => {
      const p = { n: 60, voice: instruments.indexOf(name), track };
      return move
        .phrase(p)
        .map(
          ({ at, length, pitches }) => at + ':' + pitches.join('+') + (length ? '/' + length : ''),
        )
        .join(' ');
    };
  for (const [name, notes] of [
    ['Rhodes-style', '0:60+67 4:64+72'],
    ['Acoustic piano', '0:60 2:72 4:64 6:67'],
    ['Felt piano', '0:64 2:67 4:60 6:72'],
    ['Vibraphone', '0:60+67/4 4:64+72/4'],
    ['Xylophone', '0:84/1 2:72/1 4:84/1 6:76/1 8:84/1 10:79/1'],
    ['Marimba', '0:64/1 2:67/1 4:60/1 6:72/1'],
    ['Kalimba', '0:76/1 2:79/1 4:72/1'],
    ['Meridian', '0:60+67 4:64+72'],
    ['Handpan', '0:64 2:67 4:60 6:72 8:64'],
    ['Glass bells', '0:84 4:72 8:84 12:76 16:84 20:79'],
    ['Harp', '0:60 1:72 2:64 3:67'],
    ['Bowed strings', '0:60+67'],
    ['Dusk pad', '0:60'],
    ['Saw pad', '0:60'],
    ['Square pad', '0:60+67'],
    ['Triangle pad', '0:60'],
    ['Sweep pad', '0:60'],
    ['Choir pad', '0:60+67'],
    ['Synth pluck', '0:60 1:64 2:67 3:64'],
    ['Soft lead', '0:60'],
    ['FM bell', '0:64 2:67 4:60 6:72 8:64'],
    ['Acid bass', '0:60/0.75 1:67/0.75 2:60/0.75 3:72/0.75'],
    ['Wobble bass', '0:60'],
    ['Synth brass', '0:60+67/4 4:64+72/4'],
    ['Solar wind', '0:60'],
    ['Moon chime', '0:60 2:72 4:64 6:67'],
    ['Comet pluck', '0:72 2:60 4:72 6:64 8:72 10:67'],
    ['Android choir', '0:60+67'],
    ['Arcade lead', '0:60/1 1:64/1 2:67/1 3:72/1'],
    ['Star static', '0:60'],
    ['Fuzz bass', '0:60/1.5 2:67/1.5 4:60/1.5 6:72/1.5'],
    ['Pulsar', '0:60+67'],
    ['Warm organ', '0:60+67/4 4:64+72/4'],
    ['Flute', '0:76 4:79 8:72'],
    ['Deep bass', '0:60'],
    ['Pluck bass', '0:60/1 2:67/1 4:60/1 6:72/1'],
    ['Pulse bass', '0:60/0.5 1:67/0.5 2:60/0.5 3:72/0.5'],
  ])
    assert.equal(show(name), notes, name);
  // Slow sounds play the next step at each crossing.
  const pad = { n: 60, voice: instruments.indexOf('Dusk pad'), track };
  assert.deepEqual(
    [0, 1, 2, 3, 4].map(i => move.phrase(pad, i)[0].pitches[0]),
    [60, 64, 67, 72, 60],
  );
  // A lift that would leave the range is skipped.
  assert.equal(move.phrase({ n: 90, voice: 26, track })[1].pitches[0], 90);
});
test('planets follow their galaxy unless they have a choice of their own', () => {
  const track = { root: 0, scale: 'Major', octave: 1, eachNote: true, arp: '1' },
    p = { n: 60, voice: 0, track, arp: null, octave: null, eachNote: false },
    shifts = (p, i) => move.phrase(p, i).map(step => step.shift / 12);
  assert.deepEqual(shifts(p, 0), [0, 1, 0, 1]);
  assert.deepEqual(shifts({ ...p, octave: 0 }, 1), [0, 0, 0, 0]);
  assert.deepEqual(shifts({ ...p, octave: 1 }, 1), [1, 1, 1, 1], 'its own pattern, by crossing');
  assert.deepEqual(shifts({ ...p, arp: '0' }, 1), [1]);
  // Three steps drift against four notes, so the high one lands somewhere new each time.
  const spark = { ...p, octave: move.octaves.findIndex(o => o[0] === 'Odd spark'), eachNote: true };
  assert.deepEqual(
    [0, 1, 2].flatMap(i => shifts(spark, i)),
    [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1],
  );
  // Whatever it plays was announced, so that busy songs can prepare it.
  const random = seeded(9);
  for (let k = 0; k < 20000; k++) {
    const pick = n => Math.floor(random() * n),
      q = {
        n: m.LOW + pick(m.HIGH - m.LOW + 1),
        voice: [0, 1, 2, 3, 4, 5, 13, 16, 17, 18, 26][pick(11)],
        track: { root: pick(12), scale: 'Dorian' },
        arp: String(pick(move.arps.length)),
        octave: pick(move.octaves.length),
        eachNote: random() < 0.5,
      },
      all = move.pitchesOf(q);
    for (const step of move.phrase(q, pick(50), random()))
      for (const n of step.pitches) assert.ok(all.includes(n));
  }
});
test('key-aware spelling', () => {
  assert.equal(names(0, 'Major'), 'C D E F G A B');
  assert.equal(names(10, 'Major'), 'B♭ C D E♭ F G A');
  assert.equal(names(3, 'Major'), 'E♭ F G A♭ B♭ C D');
  assert.equal(names(6, 'Major'), 'F♯ G♯ A♯ B C♯ D♯ E♯');
  assert.equal(names(0, 'Natural minor'), 'C D E♭ F G A♭ B♭');
  assert.equal(names(9, 'Harmonic minor'), 'A B C D E F G♯');
  assert.equal(names(0, 'Blues'), 'C E♭ F G♭ G B♭');
  assert.equal(m.keyName({ root: 3, scale: 'Major' }), 'E♭ major');
  assert.equal(m.noteName(60), 'C4');
  assert.equal(m.noteName(59, { root: 6, scale: 'Major' }), 'B3');
  assert.equal(m.noteName(65, { root: 6, scale: 'Major' }), 'E♯4');
  assert.equal(m.noteName(24), 'C1');
  assert.equal(m.noteName(96), 'C7');
  for (const scale in m.scales)
    for (let root = 0; root < 12; root++) {
      const key = { root, scale },
        all = Array.from({ length: 12 }, (_, i) => m.pitchName(i, key));
      assert.equal(new Set(all).size, 12, m.keyName(key) + ' ' + all);
      if (m.scales[scale].length === 7)
        assert.equal(
          new Set(m.pitchSet(key).map(n => m.pitchName(n, key)[0])).size,
          7,
          'one letter per degree',
        );
    }
});
test('scale setting stays in scale, in range and near the current register', () => {
  const random = seeded(3);
  for (const scale in m.scales)
    for (let root = 0; root < 12; root++)
      for (const center of [24, 40, 52, 66, 80, 96])
        for (const r of [undefined, random]) {
          const notes = m.scaleNotes({ root, scale }, center, r),
            set = m.pitchSet({ root, scale });
          assert.equal(new Set(notes).size, 6);
          assert.deepEqual(
            notes,
            [...notes].sort((a, b) => b - a),
          );
          for (const n of notes) assert.ok(set.includes(n % 12) && n >= m.LOW && n <= m.HIGH);
          if (!r && center >= 48 && center <= 72)
            assert.ok(Math.abs(notes.reduce((a, b) => a + b) / 6 - center) <= 9);
        }
  assert.equal(m.noteName(m.scaleNotes({ root: 2, scale: 'Major' }, 66.8)[0]), 'D5');
});
test('randomize covers the scale evenly', () => {
  const random = seeded(9),
    seen = {};
  for (let i = 0; i < 15000; i++)
    for (const n of m.scaleNotes({ root: 0, scale: 'Major' }, 60, random))
      seen[n] = (seen[n] ?? 0) + 1;
  const counts = Object.values(seen);
  assert.equal(counts.length, 15);
  for (const c of counts) assert.ok(Math.abs(c / 6000 - 1) < 0.05);
});
test('the whole song moves only while every note stays in range', () => {
  assert.ok(m.canShift([60], 1));
  assert.ok(!m.canShift([96], 1));
  assert.ok(m.canShift([96], -1));
  assert.ok(!m.canShift([24, 60], -1));
  assert.ok(m.canShift([60], 1, 10));
  assert.ok(!m.canShift([60], 1, 11));
  assert.ok(!m.canShift([], 1));
});
test('generated songs are in range and playable, and leave the key only on purpose', () => {
  const random = seeded(5);
  let outside = 0;
  for (let k = 0; k < 3000; k++) {
    const s = composeSong(random),
      set = m.pitchSet(s.home),
      strays = s.parts
        .flatMap(t => t.notes)
        .filter(p => !isDrum(p.voice) && !set.includes(p.n % 12));
    // Never more than the one wrong note that a riff can be built around.
    assert.ok(strays.length <= 1 && (!strays.length || s.daring > 0));
    outside += strays.length;
    for (const p of s.parts.flatMap(t => t.notes))
      assert.ok(
        p.n >= m.LOW && p.n <= m.HIGH && p.phase >= 0 && p.phase < 1 && instruments[p.voice],
      );
  }
  assert.ok(outside > 3000 * 0.06 && outside < 3000 * 0.25, String(outside));
});
test('built-in songs are complete, in range and start on the beat', () => {
  assert.equal(titles.length, 6);
  assert.equal(new Set(titles).size, 6);
  titles.forEach((title, i) => {
    const s = preset(i);
    assert.deepEqual(readSong(s), { song: s, replaced: 0 });
    assert.equal(s.title, title);
    assert.match(title, /^[A-Z][a-z]+ [A-Z][a-z]+$/);
    // Beats until the first kick drum.
    const kick = s.parts[2].notes.find(p => p.voice === 7);
    assert.ok(Math.abs((1 - kick.phase) * kick.period) < 1e-6, title);
  });
  assert.equal(instruments.length, 46);
});
test('octave patterns move by whole octaves and stay in range', () => {
  const p = { n: 60, voice: 0, track: { root: 0, scale: 'Major', arp: '0', octave: 0 } },
    shift = (i, dice) => move.phrase(p, i, dice)[0].shift,
    run = (name, n = 60) => {
      p.track.octave = move.octaves.findIndex(o => o[0] === name);
      p.n = n;
      return Array.from({ length: 8 }, (_, i) => shift(i, 0.5) / 12).join(' ');
    };
  for (const [name, steps] of [
    ['Off', '0 0 0 0 0 0 0 0'],
    ['Up and back', '0 1 0 1 0 1 0 1'],
    ['Climb', '0 1 2 1 0 1 2 1'],
    ['Wave', '0 1 0 -1 0 1 0 -1'],
    ['Fall', '1 0 -1 1 0 -1 1 0'],
    ['Double bounce', '0 0 1 1 0 0 1 1'],
    ['Odd spark', '0 0 1 0 0 1 0 0'],
    ['Five-step drift', '0 1 0 -1 0 0 1 0'],
    ['Pinch', '1 -1 0 1 -1 0 1 -1'],
    ['Hold and jump', '0 0 0 0 0 1 2 1'],
    ['Staircase pair', '0 1 1 2 0 1 1 2'],
    ['Swell', '-1 -1 0 1 0 -1 -1 0'],
  ])
    assert.equal(run(name), steps, name);
  assert.equal(run('Climb', 80), '0 1 0 1 0 1 0 1', 'a jump past C7 is skipped');
  assert.equal(run('Wave', 26), '0 1 0 0 0 1 0 0');
  assert.deepEqual(
    move.octaves.slice(0, 5).map(o => o[0]),
    ['Off', 'Up and back', 'Climb', 'Wave', 'Random'],
    'saved songs refer to patterns by position',
  );
  p.track.octave = 4;
  p.n = 60;
  const random = seeded(3),
    seen = {};
  for (let i = 0; i < 40000; i++) {
    const s = shift(i, random());
    seen[s] = (seen[s] ?? 0) + 1;
  }
  assert.ok(
    Math.abs(seen[0] / 40000 - 0.5) < 0.02 &&
      Math.abs(seen[12] / 40000 - 0.25) < 0.02 &&
      Math.abs(seen[-12] / 40000 - 0.25) < 0.02,
  );
  // The octave must not depend on whether a low hit chance let the note play.
  const low = {};
  let n = 0;
  for (let i = 0; i < 200000; i++) {
    const r = random();
    if (r < 0.2) {
      n++;
      const s = shift(i, r);
      low[s] = (low[s] ?? 0) + 1;
    }
  }
  assert.ok(Math.abs(low[0] / n - 0.5) < 0.02 && Math.abs(low[12] / n - 0.25) < 0.02);
  assert.equal(shift(7, 0.123), shift(7, 0.123));
});
test('octave arrows fade from 6 to 11 on the clock face', () => {
  const at = hour => move.arrowFade(3 + hour / 12);
  for (const h of [0, 3, 6]) assert.equal(at(h), 1);
  assert.ok(Math.abs(at(8.5) - 0.5) < 1e-9);
  for (const h of [11, 11.5, 11.99]) assert.ok(at(h) < 1e-9);
});
test('every song has its own words, and they match what is playing', () => {
  const build = s => s.parts.map(t => ({ ...t, planets: t.notes })),
    all = Object.values(scenes).flat();
  assert.equal(all.length, 100);
  assert.equal(new Set([...all, ...wide]).size, 180);
  const s = preset(titles.indexOf('Slow Bloom')),
    [melody, bass, drums] = build(s),
    say = (t, i = 0, tale = 'Slow Bloom') => piece(tale, i, t);
  assert.match(scene('Slow Bloom', s.home), /garden/);
  assert.match(say(melody), /Marimba and vibraphone unfold quietly/);
  assert.match(say(drums, 2), /kick drum/);
  assert.doesNotMatch(
    say({ ...melody, planets: melody.planets.map(p => ({ ...p, voice: 15 })) }),
    /arimba/,
  );
  assert.match(
    say({ ...melody, planets: melody.planets.map(p => ({ ...p, voice: 15 })) }),
    /harp/i,
  );
  assert.match(say({ ...melody, mute: true }), /^Muted/);
  assert.notEqual(say({ ...melody, arp: '0', octave: 0 }), say(melody));
  const called =
    /^(A Meridian chime|A string section|The (warm organ|flute|deep bass|vibraphone|electric piano|felt piano|kalimba|handpan|harp|dusk pad|pluck bass|pulse bass|acid bass|wobble bass|\w+ pad|solar wind|moon chime|comet pluck|android choir|arcade lead|star static|fuzz bass|pulsar|synth pluck|soft lead|FM bell|synth brass|acoustic piano|xylophone|marimba|glass bells|kick|snare|hi-hat|low tom|woodblock|rim click|shaker|clap|ride)) /;
  const random = seeded(3),
    heard = new Set();
  for (let k = 0; k < 2000; k++) {
    const s = composeSong(random),
      t = scene(s.title, s.home);
    assert.ok(!titles.includes(s.title), 'a new song never takes a built-in name');
    assert.ok([...all, ...wide].includes(t));
    heard.add(t);
    build(s).forEach((tr, i) => {
      const text = piece(s.title, i, tr, s.home);
      assert.ok(/[.!]$/.test(text) && !/undefined|\{|NaN/.test(text) && text.length < 200, text);
      for (const [word, v] of [
        ['kick', 7],
        ['hi-hat', 9],
        ['woodblock', 20],
        ['marimba', 1],
        ['flute', 3],
      ])
        if (text.toLowerCase().includes(word))
          assert.ok(
            tr.planets.some(p => p.voice === v),
            text,
          );
    });
    const lines = build(s)
      .flatMap((tr, i) => piece(s.title, i, tr, s.home).split(/(?<=[.!?]) /))
      .map(x => x.replace(called, ''));
    assert.equal(new Set(lines).size, lines.length, 'no line twice in a song: ' + lines);
  }
  assert.ok(heard.size > 170, heard.size + ' scenes');
  for (const n of ['2', ' 3', ' (2)']) {
    assert.equal(scene('Still Sea' + n, s.home), scene('Still Sea', s.home));
    assert.equal(scene('Still Haze' + n, s.home), scenes.Still[8]);
  }
  const { song } = readSong({ ...composeSong(random), title: 'For Mum', tale: 'Gold Rain' });
  assert.equal(scene(song.tale, song.home), 'Sun shower. Nobody runs.');
});
test('new songs range from calm to quick and use every kind of movement', () => {
  const random = seeded(12),
    count = 3000,
    seen = {},
    quiet = [9, 22, 24],
    // In a whole galaxy, or on one of its planets.
    arps = t => t.arp !== '0' || t.notes.some(p => p.arp !== null),
    jumps = t => t.octave > 0 || t.notes.some(p => p.octave);
  const saw = what => (seen[what] = (seen[what] ?? 0) + 1);
  for (let i = 0; i < count; i++) {
    const s = composeSong(random),
      planets = toTracks(s).flatMap(t => t.planets),
      melody = planets.filter(p => jobOf(p) === 'melody'),
      own = s.parts.some(t => t.num !== t.den);
    saw(s.bpm < 80 ? 'calm' : s.bpm < 110 ? 'steady' : 'bright');
    saw(s.home.scale);
    if (own) saw('speed');
    if (s.parts.some(arps)) saw('arpeggio');
    if (s.parts.some(jumps)) saw('octaves');
    s.parts.forEach((t, i) => {
      if (t.num !== t.den) saw('speed' + i);
      if (arps(t)) saw('arp' + i);
      if (jumps(t)) saw('octave' + i);
    });
    if (s.bpm > 110) assert.doesNotMatch(s.title, /Low|Soft|Slow|Still/);
    if (s.bpm > 80) {
      // Either enough of the melody can be counted on to be a riff, or all of it is left to chance.
      const sure = melody.filter(p => p.on && p.chance >= 85).length,
        loose = melody.every(p => p.chance <= 75);
      assert.ok(loose || sure >= 3, melody.map(p => p.chance).join());
      saw(loose ? 'loose' : 'riff');
    }
    // Cymbals and shakers stay under the kick, and the song always has a first beat.
    const kick = planets.find(p => p.voice === 7 && p.chance === 100),
      loudness = p => p.level * p.track.level;
    assert.ok(kick.on && kick.level >= 0.95);
    assert.ok((4 * kick.track.num) / kick.track.den / kick.period >= 2, 'two kicks a bar');
    for (const p of planets)
      if (quiet.includes(p.voice)) assert.ok(loudness(p) <= 0.55 * loudness(kick));
    assert.equal(melody.length, 6);
    // The riff's wrong note can land on one of the others.
    assert.ok(new Set(melody.map(p => p.n)).size >= 5, 'different melody notes');
  }
  for (const mood of ['calm', 'steady', 'bright']) assert.ok(seen[mood] > count * 0.28, mood);
  for (const scale of Object.keys(m.scales).filter(s => s !== 'Chromatic'))
    assert.ok(seen[scale] > count * 0.1, scale);
  for (const [move, least, most] of [
    ['speed', 0.45, 0.55],
    ['arpeggio', 0.5, 0.7],
    ['octaves', 0.6, 0.8],
  ])
    assert.ok(seen[move] > count * least && seen[move] < count * most, move + ' ' + seen[move]);
  assert.ok(seen.loose > seen.riff * 0.25 && seen.loose < seen.riff * 0.6, 'loose ' + seen.loose);
  // No galaxy is left out.
  for (const move of ['speed', 'arp', 'octave']) {
    const each = [0, 1, 2].map(i => seen[move + i]);
    assert.ok(Math.min(...each) > Math.max(...each) * 0.8, move + ' ' + each);
  }
});
test('new songs use everything Meridian can do, without crowding', () => {
  const random = seeded(21),
    count = 4000,
    used = { arp: new Set(), octave: new Set(), voice: new Set() };
  let own = 0,
    eachNote = 0,
    plain = 0,
    full = 0;
  const rests = {};
  for (let k = 0; k < count; k++) {
    const song = composeSong(random),
      { bpm, parts } = song,
      mood = bpm < 80 ? 'calm' : bpm < 110 ? 'steady' : 'bright',
      resting = parts.flatMap(track => track.notes.filter(p => !p.on)).length;
    let moves = false;
    rests[resting] = (rests[resting] ?? 0) + 1;
    if (busiest(song) > ROOM[mood]) full++;
    for (const track of parts) assert.ok(track.notes.filter(p => p.on).length >= 3);
    const planets = toTracks(song).flatMap(track => track.planets),
      backbeat = p => ['Snare', 'Clap'].includes(instruments[p.voice]) && p.chance >= 90,
      basses = planets.filter(p => jobOf(p) === 'bass'),
      lowest = Math.min(...basses.map(p => p.n));
    assert.ok(
      planets.some(p => p.on && backbeat(p)),
      'the backbeat plays',
    );
    assert.ok(
      basses.some(p => p.on && p.n === lowest),
      'the lowest bass plays',
    );
    for (const track of parts)
      for (const note of track.notes) {
        const p = { ...note, track },
          arp = p.arp ?? track.arp,
          octave = p.octave ?? track.octave;
        used.voice.add(p.voice);
        if (isDrum(p.voice)) {
          assert.ok(p.arp === null && p.octave === null, 'drums stay as they are');
          continue;
        }
        used.arp.add(arp);
        used.octave.add(octave);
        if (arp !== '0' || octave) moves = true;
        if (p.arp !== null) own++;
        if ((p.octave === null ? track : p).eachNote && move.canMoveEachNote(p)) eachNote++;
        // A galaxy at more than the song's speed has no arpeggios, and basses do not dip.
        if (track.num > track.den) assert.equal(arp, '0');
        if (lowVoices.includes(p.voice))
          for (let i = 0; i < 12; i++)
            for (const step of move.phrase(p, i, 0.6)) assert.ok(step.shift >= 0);
      }
    if (!moves) plain++;
  }
  assert.equal(used.arp.size, move.arps.length);
  assert.equal(used.octave.size, move.octaves.length);
  assert.equal(used.voice.size, instruments.length);
  assert.ok(own > count * 0.3 && eachNote > count * 0.15, own + ' ' + eachNote);
  // Some songs stay simple, so that movement is still a surprise.
  assert.ok(plain > count * 0.12 && plain < count * 0.45, String(plain));
  assert.ok(full < count * 0.01, full + ' songs too full');
  assert.ok(
    Object.keys(rests).every(n => n <= 5) && rests[0] < count * 0.25,
    JSON.stringify(rests),
  );
});
// Every planet at its starting place, as when a song begins.
const clockOf = tracks => {
  for (const p of tracks.flatMap(t => t.planets)) p.pos = p.phase;
  return { total: 0 };
};
test('a song keeps coming back to Main, and every drop brings back what was missing', () => {
  const random = seeded(31),
    names = new Set();
  let bars = 0,
    drops = 0,
    natural = 0,
    main = 0,
    kick = 0;
  for (let k = 0; k < 400; k++) {
    const song = composeSong(random),
      tracks = toTracks(song),
      form = new Form(song),
      seconds = beats => (beats * 60) / song.bpm;
    form.follow(tracks, clockOf(tracks));
    const [first, second] = [form.round(0), form.round(1)];
    // A new song shows what it is at once. The quiet start is for when it comes around again.
    const opening = first.parts[0];
    assert.ok(opening.layers.includes('kick') && opening.layers.includes('bass'));
    assert.equal(first.parts[1].name, 'Main');
    assert.ok(seconds(first.parts[1].at) <= 5, 'Main within five seconds');
    assert.equal(second.parts[0].name, 'Intro');
    assert.equal(second.start, first.start + first.length);
    for (const round of [first, second]) {
      const order = [];
      let last = -1;
      round.parts.forEach(({ at, name, layers, lands }, i) => {
        const before = round.parts[i - 1],
          length = (round.parts[i + 1]?.at ?? round.length) - at,
          beat = round.start + at;
        names.add(name);
        bars += length / 4;
        if (name === 'Main') main += length / 4;
        if (layers.includes('kick')) kick += length / 4;
        if (order.at(-1) !== name) order.push(name);
        assert.ok(at > last, 'parts follow each other');
        last = at;
        // Everything but a held breath starts on a bar.
        if (layers.length) assert.equal(at % 4, 0);
        else assert.ok(!tracks.some(t => t.planets.some(p => form.includes(p, beat))));
        // A Main plays the riff to its end before anything changes.
        if (name === 'Main') assert.equal((beat + length) % (4 * song.phrase), 0);
        if (name === 'Main') assert.ok(seconds(length) >= 25, 'long enough to get to know');
        if (!lands) return;
        assert.ok(!before.layers.includes('kick') && layers.includes('kick'));
        const [found] = form.moments(beat - 1, beat);
        assert.equal(found.beat, beat);
        drops++;
        const due = name =>
          form.planetsOf(name).some(p => {
            const cycle = (p.period * p.track.den) / p.track.num,
              turns = p.phase + beat / cycle;
            return Math.abs(turns - Math.round(turns)) * cycle < 0.02;
          });
        assert.ok(due('kick'), 'the kick is due');
        if (due('bass')) natural++;
        const strikers = form.strikers(found.strikes, beat);
        assert.ok(strikers.every(p => p.on && form.includes(p, beat) && p.voice !== 7));
      });
      // There is room between changes.
      order.forEach((name, i) => {
        if (['Breakdown', 'Variation', 'Build'].includes(name)) assert.equal(order[i - 1], 'Main');
      });
    }
    // The countdown always points forward.
    for (let beat = form.from; beat < second.start; beat += 1.5)
      assert.ok(form.at(beat).next.start > beat);
  }
  for (const name of [
    'Intro',
    'Groove',
    'Main',
    'Breakdown',
    'Build',
    'Drop',
    'Variation',
    'Outro',
  ])
    assert.ok(names.has(name), name);
  assert.ok(natural > drops * 0.85, 'the bass is due at ' + natural + ' of ' + drops + ' drops');
  assert.ok(main / bars > 0.6, 'Main is most of a song: ' + main / bars);
  assert.ok(kick / bars > 0.9, 'and the kick nearly all of it: ' + kick / bars);
});
test('the arrangement never overrules the listener', () => {
  const song = composeSong(seeded(5)),
    tracks = toTracks(song),
    planets = tracks.flatMap(t => t.planets),
    form = new Form(song),
    end = form.round(1).start,
    heard = () => {
      form.follow(tracks, clockOf(tracks));
      const all = new Set();
      for (let beat = form.from; beat < end; beat++)
        for (const p of planets) if (form.includes(p, beat)) all.add(p);
      return all;
    };
  const before = heard();
  assert.ok(
    planets.filter(p => p.on).every(p => before.has(p)),
    'every planet has its turn',
  );
  const [p] = planets.filter(p => p.on);
  Object.assign(p, { on: false, rests: false });
  assert.ok(!heard().has(p), 'one that was switched off stays off');
  // Resting planets are called in, a few at a time.
  const guests = [...heard()].filter(q => !q.on);
  assert.ok(guests.length <= 2 && guests.every(q => q.rests));
  // Switched on part of the way through, it starts with everything playing.
  const midway = new Form({ ...song, beat: 41, midway: true });
  assert.equal(midway.at(41).name, 'Main');
});
test('some songs have a bass line, and the bass gets time to itself', () => {
  const random = seeded(44),
    count = 2000,
    called = { melody: 0, bass: 0, harmony: 0, drums: 0 };
  let lines = 0,
    alone = 0,
    held = 0;
  for (let k = 0; k < count; k++) {
    const song = composeSong(random),
      tracks = toTracks(song),
      form = new Form(song),
      planets = tracks.flatMap(track => track.planets),
      bass = planets.find(p => jobOf(p) === 'bass' && p.arp !== null);
    form.follow(tracks, clockOf(tracks));
    for (const [p, layer] of form.cast) if (layer === 'guest') called[jobOf(p)]++;
    if (bass) {
      lines++;
      assert.ok(bass.on && bass.chance === 100 && (1 - bass.phase) * bass.period < 1e-6);
      // Root, fifth and octave only, so that it never turns to mud.
      const heard = move.phrase(bass).flatMap(step => step.pitches.map(n => (n - bass.n) % 12)),
        fifth = m.triad(bass.n, bass.track)[1];
      assert.ok(heard.length >= 4 && heard.every(n => n === 0 || n === fifth), heard.join());
    }
    for (const { layers, lands } of form.round(0).parts) {
      if (layers.includes('bass') && !layers.includes('chords')) {
        if (lands) held++;
        else if (!layers.includes('lead')) alone++;
      }
    }
  }
  assert.ok(lines > count * 0.3 && lines < count * 0.45, String(lines));
  assert.ok(alone > count * 0.15 && held > count * 0.2, alone + ' ' + held);
  // Resting planets are called in from both melody and harmony, not always the first ones.
  assert.ok(called.melody > count * 0.2, String(called.melody));
  assert.ok(called.harmony > count * 0.2, String(called.harmony));
});
test('chords move by the scale, or out of it', () => {
  const key = { root: 0, scale: 'Major' },
    name = chord => h.chordName(chord, key);
  assert.deepEqual(
    [0, 3, 4, -2, 1, -1].map(step => name({ step })),
    ['C', 'F', 'G', 'Am', 'Dm', 'B°'],
  );
  assert.equal(name({ jump: -2 }), 'A♯');
  // C, E and G become F, A and C.
  assert.deepEqual(
    [60, 64, 67].map(n => h.moved(n, { step: 3 }, key)),
    [65, 69, 72],
  );
  assert.deepEqual(
    [60, 64, 67].map(n => h.moved(n, { step: -2 }, key)),
    [57, 60, 64],
  );
  assert.equal(
    h.moved(61, { step: 3 }, key),
    66,
    'a note outside the scale moves as the root does',
  );
  const track = { index: 1, ...key },
    harmony = new h.Harmony({ loop: [{ step: 0 }, { step: 3 }], bars: 2 });
  assert.equal(harmony.noteOf({ n: 60, voice: 17, track }, 9, null), 65);
  assert.equal(harmony.noteOf({ n: 60, voice: 17, track: { ...track, index: 0 } }, 9, null), 60);
  assert.deepEqual(harmony.changes(0, 32, null), [8, 16, 24, 32]);
});
test('new songs use theory as a guide, and no two go the same way', () => {
  const random = seeded(77),
    count = 3000,
    loops = new Set(),
    kinds = {};
  let one = 0,
    borrowed = 0,
    away = 0,
    shy = 0,
    bold = 0;
  for (let k = 0; k < count; k++) {
    const song = composeSong(random),
      tracks = toTracks(song),
      form = new Form(song),
      { chords, daring } = song;
    form.follow(tracks, clockOf(tracks));
    if (daring < 0.1) shy++;
    if (daring > 0.8) bold++;
    if (!chords) one++;
    else {
      loops.add(JSON.stringify([chords.loop, chords.bars, song.home.scale]));
      if (chords.loop.some(c => c.jump)) borrowed++;
      if (chords.loop[0].step !== 0) away++;
      const harmony = new h.Harmony(chords),
        round = form.round(0);
      round.parts.forEach(({ at, name, lands }) => {
        const chord = harmony.at(at, form);
        if (['Intro', 'Groove', 'Outro'].includes(name)) assert.deepEqual(chord, h.HOME);
        // A build waits on another chord, and the drop starts the loop.
        if (lands) assert.deepEqual(chord, chords.loop[0]);
      });
    }
    // The riff plays the same three times, and then may not.
    const lead = [...form.cast].find(([, layer]) => layer === 'lead')[0],
      bars = 4 * song.phrase,
      // Counted from where the riff first begins in it.
      main = Math.ceil(form.round(0).parts.find(part => part.name === 'Main').at / bars) * bars;
    for (let time = 0; time < 4 && main + time * bars < form.round(0).parts[2].at; time++) {
      const twist = form.twistOf(lead, main + (time + 0.8) * bars);
      if (time < 3) assert.equal(twist, null);
      else if (twist) {
        const kind = twist.octave
          ? 'octave'
          : twist.silent
            ? 'silent'
            : twist.move.jump
              ? 'wrong'
              : 'step';
        kinds[kind] = (kinds[kind] ?? 0) + 1;
      } else kinds.same = (kinds.same ?? 0) + 1;
    }
  }
  assert.ok(one > count * 0.2 && one < count * 0.4, 'one chord: ' + one);
  assert.ok(loops.size > count * 0.3, loops.size + ' different loops');
  assert.ok(borrowed > count * 0.1 && away > 0 && shy > count * 0.1 && bold > count * 0.05);
  for (const kind of ['octave', 'silent', 'wrong', 'step', 'same'])
    assert.ok(kinds[kind] > 20, kind);
});
test('the melody answers the riff in the gap it leaves', () => {
  const random = seeded(3);
  let checked = 0;
  while (checked < 200) {
    const song = composeSong(random),
      tracks = toTracks(song),
      form = new Form(song);
    form.follow(tracks, clockOf(tracks));
    if (!form.answering) continue;
    checked++;
    const main = form.riffFrom(form.round(0).parts.find(part => part.name === 'Main').at),
      answers = form.answersIn(main - 1, main + 32),
      lead = form.planetsOf('lead');
    assert.ok(answers.length >= 2);
    // Planned a little at a time, it comes out the same.
    const pieces = [];
    for (let b = main - 1; b < main + 32; b += 0.25) pieces.push(...form.answersIn(b, b + 0.25));
    assert.deepEqual(
      pieces.map(a => a.beat),
      answers.map(a => a.beat).sort((a, b) => a - b),
    );
    for (const { beat, p } of answers) {
      assert.ok(p.on && lead.every(q => !form.includes(q, beat)), 'the riff leaves room');
    }
  }
});
test('long notes keep to the chord, whatever their arpeggio', () => {
  const key = { root: 0, scale: 'Major' },
    track = { index: 1, ...key },
    over = (n, step, voice = 17) => h.above({ n, voice, track }, { step });
  // Over C, E goes on to G and C. Over F, its place is taken by A, which goes on to C and F.
  assert.deepEqual(over(64, 0), [3, 8]);
  assert.equal(h.fitted(64, { step: 3 }, key), 69);
  assert.deepEqual(over(64, 3), [3, 8]);
  assert.deepEqual(over(67, 0, 18), [5, 5], 'a bass keeps to the root and the fifth');
  assert.equal(over(62, 0), null);
  const random = seeded(41);
  let notes = 0,
    astray = 0;
  for (let k = 0; k < 400; k++) {
    const song = composeSong(random),
      harmony = h.harmonyOf(song),
      planets = toTracks(song).flatMap(track => track.planets);
    for (const p of planets.filter(p => ['harmony', 'bass'].includes(jobOf(p))))
      for (let beat = 0; beat < 64; beat += 4) {
        const tones = h.tonesOf(harmony.at(beat, null), song.home),
          n = harmony.noteOf(p, beat, null);
        for (const { pitches } of move.phrase(p, beat / 4, 0.3, n, harmony.over(p, beat, null)))
          for (const pitch of pitches) {
            notes++;
            if (!tones.some(tone => (pitch - song.home.root - tone) % 12 === 0)) astray++;
          }
      }
  }
  assert.ok(astray < notes * 0.02, astray + ' of ' + notes);
});
// Every planet of a new song, in all three galaxies.
const planetsOf = song => toTracks(song).flatMap(track => track.planets);
const formOf = song => {
  const tracks = toTracks(song),
    form = new Form(song);
  form.follow(tracks, clockOf(tracks));
  return { form, planets: tracks.flatMap(track => track.planets) };
};
test('melodies share out their sounds evenly', () => {
  const random = seeded(8),
    decks = new Decks(),
    count = 3000,
    songs = {};
  for (let k = 0; k < count; k++) {
    const melody = planetsOf(composeSong(random, { decks })).filter(p => jobOf(p) === 'melody');
    for (const v of new Set(melody.map(p => instruments[p.voice]))) songs[v] = (songs[v] ?? 0) + 1;
  }
  assert.deepEqual(Object.keys(songs).sort(), Object.values(groups).flat().sort());
  // Each sound comes up as often as the others in its group.
  for (const [name, group] of Object.entries(groups)) {
    const usual = group.filter(v => !slow.includes(v)).map(v => songs[v]);
    assert.ok(Math.min(...usual) > Math.max(...usual) * 0.7, name + ' ' + usual);
  }
});
test('sounds are dealt like cards, and the decks survive a visit', () => {
  const random = seeded(5),
    electronic = ['Pulse bass', 'Acid bass', 'Wobble bass', 'Fuzz bass'],
    basses = [];
  let decks = new Decks();
  for (let k = 0; k < 600; k++) {
    decks = new Decks(JSON.parse(JSON.stringify(decks)));
    const planets = planetsOf(composeSong(random, { decks })),
      used = new Set(planets.filter(p => jobOf(p) === 'bass').map(p => instruments[p.voice]));
    assert.equal(used.size, 1, 'one bass sound in each song');
    basses.push(...used);
  }
  basses.forEach((bass, i) => {
    const last = basses.slice(Math.max(0, i - 2), i + 1);
    if (i) assert.notEqual(bass, basses[i - 1]);
    if (i > 1) assert.ok(!last.every(b => electronic.includes(b)), last.join());
  });
  for (const bass of new Set(basses)) assert.equal(basses.filter(b => b === bass).length, 100);
  // Anything odd in storage is left out.
  for (const kept of [null, 5, { left: { bass: ['x', 3] } }, { left: [], past: 'a' }])
    composeSong(random, { decks: new Decks(kept) });
});
test('jobs move between galaxies, and each planet keeps its own', () => {
  const random = seeded(4),
    count = 2000,
    where = { melody: [0, 0, 0], bass: [0, 0, 0], harmony: [0, 0, 0], drums: [0, 0, 0] };
  let mixed = 0;
  for (let k = 0; k < count; k++) {
    const song = composeSong(random),
      tracks = toTracks(song);
    for (const { index, planets } of tracks) {
      assert.equal(planets.length, 6);
      assert.ok(roleOf(planets));
      for (const p of planets) where[jobOf(p)][index]++;
    }
    const jobs = tracks.map(t => t.planets.map(jobOf));
    if (jobs.some(js => js.includes('drums') && js.some(job => job !== 'drums'))) mixed++;
  }
  for (const [job, each] of Object.entries(where))
    assert.ok(Math.min(...each) > Math.max(...each) * 0.8, job + ' ' + each);
  assert.ok(mixed > count * 0.2 && mixed < count * 0.8, String(mixed));
  // Songs from before go by their galaxy.
  const roles = toTracks(preset(0)).map(track => roleOf(track.planets));
  assert.deepEqual(roles, ['Melody', 'Bass & harmony', 'Percussion']);
});
test('each time through changes something, and every fourth is as written', () => {
  const random = seeded(9);
  let handoffs = 0;
  for (let k = 0; k < 300; k++) {
    const song = composeSong(random),
      { form } = formOf(song);
    for (let i = 0; i < 5; i++) {
      const shifts = form.shiftsIn(i);
      if (i % 4) assert.ok(shifts.length === 1 || shifts.length === 2);
      else assert.equal(shifts.length, 0);
      handoffs += form.round(i).parts.filter(part => part.name === 'Handoff').length;
    }
    const { form: still } = formOf({ ...song, shifts: false });
    for (let i = 0; i < 3; i++)
      assert.ok(still.round(i).parts.every(part => part.name !== 'Handoff'));
    assert.equal(still.extrasIn(0, 400).length, 0, 'older songs play as they did');
  }
  assert.ok(handoffs > 100, String(handoffs));
});
test('some songs have no pads, and in pad songs the pads answer the melody', () => {
  const random = seeded(15),
    decks = new Decks(),
    count = 1500,
    kinds = { none: 0, light: 0, many: 0 };
  let answered = 0;
  for (let k = 0; k < count; k++) {
    const song = composeSong(random, { decks }),
      harmony = planetsOf(song).filter(p => jobOf(p) === 'harmony'),
      pads = harmony.filter(isPad);
    if (song.swells) {
      kinds[pads.length ? 'light' : 'none']++;
      assert.ok(pads.length <= 2 && pads.every(p => p.chance <= 35), 'they come in seldom');
      continue;
    }
    kinds.many++;
    // Two that can be counted on, or a pair, over which another comes and goes.
    assert.ok(pads.length && harmony.some(p => p.on && p.chance === 100));
    assert.ok(pads.some(p => p.on && p.chance <= 60));
    const beat = p => ((1 - p.phase) * p.period * p.track.den) / p.track.num,
      apart = (a, b) => Math.abs(((beat(a) - beat(b) + 10) % 4) - 2),
      steady = harmony.filter(p => p.on && p.chance === 100);
    if (steady.some(a => pads.some(b => a !== b && apart(a, b) < 0.01))) answered++;
  }
  assert.ok(kinds.none > count * 0.35 && kinds.none < count * 0.65, JSON.stringify(kinds));
  assert.ok(kinds.many > count * 0.18 && kinds.many < count * 0.35, JSON.stringify(kinds));
  assert.ok(answered > kinds.many * 0.7, answered + ' of ' + kinds.many);
  // A melody on the first four beats of eight leaves the rest open.
  const notes = [1, 2, 3, 4].map(at => ({ voice: 0, on: true, chance: 100, period: 8, at }));
  for (const p of notes) p.phase = 1 - p.at / p.period;
  assert.equal(gapIn({ num: 1, den: 1, notes }), 6);
});
test('planets are steered to the meridian for every note, and never turn back', () => {
  const random = seeded(3);
  for (let k = 0; k < 2000; k++) {
    const cycle = 1 + Math.floor(random() * 16),
      last = 100 - random() * cycle,
      calls = [100 + random() * 12, 100 + random() * 30].sort((a, b) => a - b),
      about = { last, cycle, bpm: 60 + random() * 80, calls, silent: () => k % 2 === 0 };
    for (const call of calls.filter(at => at < last + cycle)) {
      const { from, to, ...path } = stretch(call + 1e-6, about),
        ends = [from, to].map(beat => along({ from, to, ...path }, beat));
      assert.ok(Math.abs(from - call) < 0.021, 'a stretch begins on the call');
      if (path.natural) continue;
      for (const turn of ends) assert.ok(Math.abs(turn - Math.round(turn)) < 1e-6, ends.join());
      let before = 0;
      for (let i = 0; i <= 40; i++) {
        const turn = along({ from, to, ...path }, from + ((to - from) * i) / 40);
        assert.ok(turn >= before - 1e-9, 'it went backwards');
        before = turn;
      }
    }
  }
});
// An engine that writes down what it would play, over a stretch of time.
function rehearse(song, { seconds, ahead, every }) {
  const tracks = toTracks(song),
    // Always the same roll, since a longer runway asks for them in another order.
    engine = new Engine(tracks, { random: () => 0.5 }),
    played = [];
  for (const track of tracks) track.beat = 0;
  engine.clock.bpm = song.bpm;
  engine.clock.reset();
  engine.clock.t0 = 1;
  engine.ctx = { currentTime: 0 };
  engine.form = new Form(song);
  engine.harmony = h.harmonyOf(song);
  engine.form.follow(tracks, engine.clock);
  // A step of an arpeggio can meet a note that opens a part, and each of them is a note.
  engine.ring = (p, t, _, { at }) =>
    played.push([p.track.index + ':' + p.index, t.toFixed(4), at].join(' '));
  for (let t = 0.95; t < seconds; t += every) engine.schedule(t, Math.min(t + ahead, seconds));
  return played.sort();
}
test('a hidden page plays the same notes as a visible one, each of them once', () => {
  // Six seconds at a time, as after an edit or on the way back from another app.
  const songs = [composeSong(seeded(3))];
  for (let k = 0; k < 30; k++) songs.push(composeSong(seeded(900 + k * 13)));
  for (const song of songs) {
    const hidden = rehearse(song, { seconds: 240, ahead: 6, every: 6 }),
      visible = rehearse(song, { seconds: 240, ahead: 0.3, every: 0.05 });
    assert.equal(new Set(hidden).size, hidden.length, song.title);
    assert.deepEqual(hidden, visible, song.title);
  }
});
test('planets at 0% never play', () => {
  for (let k = 0; k < 20; k++) {
    const song = composeSong(seeded(900 + k * 13)),
      notes = song.parts.flatMap(part => part.notes),
      quiet = notes.filter((_, i) => i % 2);
    for (const p of quiet) p.chance = 0;
    const played = rehearse(song, { seconds: 90, ahead: 0.3, every: 0.05 }),
      silent = song.parts.flatMap((part, i) =>
        part.notes.flatMap((p, j) => (p.chance ? [] : [i + ':' + j])),
      );
    for (const note of played) assert.ok(!silent.includes(note.split(' ')[0]), note);
  }
});
test('edits leave the song in the part that is playing', () => {
  for (let k = 0; k < 40; k++) {
    const song = composeSong(seeded(900 + k * 13)),
      { form, planets } = formOf(song),
      tracks = [...new Set(planets.map(p => p.track))],
      where = beat => {
        const { name, round, since } = form.at(beat);
        return [name, round, since].join();
      };
    for (const total of [0, 37, 100, 280, 500, 900]) {
      const clock = { total };
      form.follow(tracks, clock);
      const past = [];
      for (let beat = 0; beat <= total; beat += 4) past.push(where(beat));
      for (const layer of ['chords', 'kick', 'bass']) {
        const changed = form.planetsOf(layer),
          levels = changed.map(p => p.level);
        for (const p of changed) p.level = 0;
        form.follow(tracks, clock);
        past.forEach((part, i) => assert.equal(where(i * 4), part, song.title));
        // Nobody is left to take the tune, so what is still to come does without.
        if (layer === 'chords')
          for (const { name, at } of form.round(form.at(total).round).parts)
            if (name === 'Handoff')
              assert.ok(form.round(form.at(total).round).start + at <= total + 0.01);
        changed.forEach((p, i) => (p.level = levels[i]));
        form.follow(tracks, clock);
        past.forEach((part, i) => assert.equal(where(i * 4), part, song.title));
      }
    }
  }
});
test('a drop follows the kick until it is there', () => {
  let moved = 0,
    falseOnes = 0;
  for (let k = 0; k < 120; k++) {
    const { form, planets } = formOf(composeSong(seeded(900 + k * 13))),
      tracks = [...new Set(planets.map(p => p.track))],
      drop = () => form.round(0).parts.find(part => part.lands)?.at,
      before = drop();
    if (!before) continue;
    const cycle = p => (p.period * p.track.den) / p.track.num,
      [kick] = form.planetsOf('kick').sort((a, b) => cycle(a) - cycle(b)),
      total = before - 6,
      { name } = form.at(total);
    if (name === 'Drop') falseOnes++;
    for (const p of planets) p.pos = 0.3;
    form.follow(tracks, { total });
    const turns = 0.3 + (drop() - total) / cycle(kick);
    assert.ok(Math.abs(turns - Math.round(turns)) * cycle(kick) < 0.02, 'on the kick');
    assert.equal(form.at(total).name, name);
    assert.ok(drop() > total);
    if (Math.abs(drop() - before) > 0.02) moved++;
  }
  assert.ok(moved > 20 && falseOnes > 5, moved + ' ' + falseOnes);
});
test('drops land on the steady kick, even when planets have been moved', () => {
  const random = seeded(19);
  let drops = 0;
  for (let k = 0; k < 1500; k++) {
    const song = composeSong(random),
      tracks = toTracks(song),
      form = new Form(song),
      clock = clockOf(tracks);
    for (const p of tracks.flatMap(t => t.planets)) p.pos = k % 2 ? 0.3 : random();
    form.follow(tracks, clock);
    const cycle = p => (p.period * p.track.den) / p.track.num,
      [kick] = form.planetsOf('kick').sort((a, b) => cycle(a) - cycle(b));
    for (const { at, lands } of form.round(0).parts) {
      if (!lands) continue;
      drops++;
      const turns = kick.pos + at / cycle(kick);
      assert.ok(Math.abs(turns - Math.round(turns)) * cycle(kick) < 0.02, song.title);
    }
  }
  assert.ok(drops > 500);
});
test('names of new songs hardly ever repeat', () => {
  const random = seeded(23),
    namer = new Namer(),
    names = Array.from({ length: 1000 }, () => composeSong(random, { namer }).title),
    lengths = {},
    // Colors and numbers come back sooner, since there are few of them.
    few =
      /^(Red|Orange|Yellow|Green|Blue|Indigo|Violet|Pink|White|Black|Silver|Gold|One|Two|Three|Four|Five|Six|Seven|Eight|Nine|Ten|Eleven|Twelve|.*teen|Twenty-One|Thirty|Forty|Fifty|Ninety-Nine|Hundred|Thousand|Million|the|for|of|on|at|in)$/;
  assert.equal(new Set(names).size, 1000);
  names.forEach((name, i) => {
    const words = name.split(' '),
      before = names.slice(Math.max(0, i - 40), i).flatMap(n => n.split(' '));
    lengths[words.length] = (lengths[words.length] ?? 0) + 1;
    assert.ok(name.length <= 26 && !titles.includes(name) && !jars(name), name);
    assert.ok(!/undefined|\[|\d/.test(name), name);
    for (const word of words)
      if (word.length > 3 && !few.test(word)) assert.ok(!before.includes(word), name);
  });
  assert.deepEqual(Object.keys(lengths), ['2', '3', '4']);
  assert.ok(
    Object.values(lengths).every(n => n > 100),
    JSON.stringify(lengths),
  );
  assert.deepEqual(
    ['Lily', 'Fox', 'Wolf', 'Moth', 'Galaxy', 'Valley', 'Jellyfish', 'Black Hole'].map(plural),
    ['Lilies', 'Foxes', 'Wolves', 'Moths', 'Galaxies', 'Valleys', 'Jellyfish', 'Black Holes'],
  );
  assert.ok(!jars('Burning Cathedral') && jars('Two Red Pilgrims') && !jars('Red Fox'));
  const { title } = composeSong(seeded(5)),
    again = composeSong(seeded(5), { taken: [title] }).title;
  assert.notEqual(again, title);
});
