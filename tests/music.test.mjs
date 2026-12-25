import test from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../core.js';
import { preset, titles, readSong, isDrum, instruments } from '../songs.js';
import { composeSong } from '../compose.js';
import { scene, scenes, piece } from '../words.js';
import { seeded } from './helpers.mjs';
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
test('arpeggio order and octave closure', () => {
  const track = { root: 0, scale: 'Major' },
    run = arp => m.arpeggio(60, { ...track, arp });
  assert.deepEqual(run('0'), [0]);
  assert.deepEqual(run('1'), [0, 4, 7, 12]);
  assert.deepEqual(run('2'), [12, 7, 4, 0]);
  assert.deepEqual(run('3'), [0, 4, 7, 4]);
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
test('generated songs are in key, in range and playable', () => {
  const random = seeded(5);
  for (let k = 0; k < 3000; k++) {
    const s = composeSong(random),
      set = m.pitchSet(s.home);
    for (const p of s.parts.flatMap(t => t.notes)) {
      if (!isDrum(p.voice)) assert.ok(set.includes(p.n % 12));
      assert.ok(
        p.n >= m.LOW && p.n <= m.HIGH && p.phase >= 0 && p.phase < 1 && instruments[p.voice],
      );
    }
  }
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
  assert.equal(instruments.length, 27);
});
test('octave patterns move by whole octaves and stay in range', () => {
  const p = { n: 60, track: { octave: 0 } },
    run = (o, n = 60) => {
      p.track.octave = o;
      p.n = n;
      return [0, 1, 2, 3, 4].map(i => m.octaveShift(p, i, 0.5) / 12);
    };
  assert.deepEqual(run(0), [0, 0, 0, 0, 0]);
  assert.deepEqual(run(1), [0, 1, 0, 1, 0]);
  assert.deepEqual(run(2), [0, 1, 2, 1, 0]);
  assert.deepEqual(run(3), [0, 1, 0, -1, 0]);
  assert.deepEqual(run(2, 80), [0, 1, 0, 1, 0], 'a jump past C7 is skipped');
  assert.deepEqual(run(3, 26), [0, 1, 0, 0, 0]);
  p.track.octave = 4;
  p.n = 60;
  const random = seeded(3),
    seen = {};
  for (let i = 0; i < 40000; i++) {
    const s = m.octaveShift(p, i, random());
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
      const s = m.octaveShift(p, i, r);
      low[s] = (low[s] ?? 0) + 1;
    }
  }
  assert.ok(Math.abs(low[0] / n - 0.5) < 0.02 && Math.abs(low[12] / n - 0.25) < 0.02);
  assert.equal(m.octaveShift(p, 7, 0.123), m.octaveShift(p, 7, 0.123));
});
test('octave arrows fade from 6 to 11 on the clock face', () => {
  const at = hour => m.arrowFade(3 + hour / 12);
  for (const h of [0, 3, 6]) assert.equal(at(h), 1);
  assert.ok(Math.abs(at(8.5) - 0.5) < 1e-9);
  for (const h of [11, 11.5, 11.99]) assert.ok(at(h) < 1e-9);
});
test('every song has its own words, and they match what is playing', () => {
  const build = s => s.parts.map(t => ({ ...t, planets: t.notes })),
    all = Object.values(scenes).flat();
  assert.equal(all.length, 100);
  assert.equal(new Set(all).size, 100);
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
    /^(A Meridian chime|A string section|The (warm organ|flute|deep bass|vibraphone|electric piano|felt piano|kalimba|handpan|harp|dusk pad|pluck bass|pulse bass|acoustic piano|xylophone|marimba|glass bells|kick|snare|hi-hat|low tom|woodblock|rim click|shaker|clap|ride)) /;
  const random = seeded(3),
    heard = new Set();
  for (let k = 0; k < 2000; k++) {
    const s = composeSong(random),
      t = scene(s.title, s.home);
    assert.ok(!titles.includes(s.title), 'a new song never takes a built-in name');
    assert.ok(Object.values(scenes).flat().includes(t));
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
  // The five names that built-in songs use have words of their own.
  assert.equal(heard.size, 95);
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
    quiet = [9, 22, 24];
  const saw = what => (seen[what] = (seen[what] ?? 0) + 1);
  for (let i = 0; i < count; i++) {
    const s = composeSong(random),
      [melody, , drums] = s.parts,
      own = s.parts.some(t => t.num !== t.den);
    saw(s.bpm < 80 ? 'calm' : s.bpm < 110 ? 'steady' : 'bright');
    saw(s.home.scale);
    if (own) saw('speed');
    if (s.parts.some(t => t.arp !== '0')) saw('arpeggio');
    if (s.parts.some(t => t.octave)) saw('octaves');
    s.parts.forEach((t, i) => {
      if (t.num !== t.den) saw('speed' + i);
      if (t.arp !== '0') saw('arp' + i);
      if (t.octave) saw('octave' + i);
    });
    if (s.bpm > 110) assert.doesNotMatch(s.title, /Low|Soft|Slow|Still/);
    if (s.bpm > 80) {
      const chances = melody.notes.map(p => p.chance),
        [loose, sparse] = m.chancePatterns[0].map(set => set.slice(1).join());
      assert.ok([loose, sparse].includes(chances.slice(1).join()));
      if (chances.slice(1).join() === sparse) saw('sparse');
      saw('airy');
      // The fastest planet, which repeats the most, plays the least.
      assert.ok(chances[0] <= 35 && melody.notes[0].level <= 0.7);
      assert.equal(melody.notes[0].period, Math.min(...melody.notes.map(p => p.period)));
    }
    // Cymbals and shakers stay under the kick, and the song always has a first beat.
    const kick = drums.notes[1];
    assert.ok(kick.voice === 7 && kick.level >= 0.95 && kick.chance === 100);
    for (const p of drums.notes) if (quiet.includes(p.voice)) assert.ok(p.level <= 0.5);
    assert.ok(new Set(melody.notes.map(p => p.n)).size === 6, 'six different melody notes');
  }
  for (const mood of ['calm', 'steady', 'bright']) assert.ok(seen[mood] > count * 0.28, mood);
  for (const scale of Object.keys(m.scales).filter(s => s !== 'Chromatic'))
    assert.ok(seen[scale] > count * 0.1, scale);
  for (const [move, least, most] of [
    ['speed', 0.45, 0.55],
    ['arpeggio', 0.13, 0.22],
    ['octaves', 0.35, 0.45],
  ])
    assert.ok(seen[move] > count * least && seen[move] < count * most, move + ' ' + seen[move]);
  assert.ok(seen.sparse / seen.airy > 0.7 && seen.sparse / seen.airy < 0.8);
  // No galaxy is favored.
  for (const [move, galaxies] of [
    ['speed', 3],
    ['arp', 2],
    ['octave', 2],
  ]) {
    const each = Array.from({ length: galaxies }, (_, i) => seen[move + i]);
    assert.ok(Math.min(...each) > Math.max(...each) * 0.75, move + ' ' + each);
  }
});
