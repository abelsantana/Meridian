// Chords that move under a song. The melody stays where it is, and the bass and the harmony
// planets go from chord to chord. No DOM, audio or storage access.
import { pitchName, scales, triad, wrap } from './core.js';
import { jobOf, lowVoices } from './songs.js';

const BAR = 4;
export const HOME = { step: 0 };
// A chord is how far everything moves from the home chord: `step` counts notes of the scale, and
// `jump` counts semitones, which can leave the key.
const same = (a, b) => a.step === b.step && a.jump === b.jump;

// Moves a pitch by steps of the scale, or out of it. Notes outside the scale move as far as the
// root does.
export function moved(n, chord, { root, scale }) {
  if (chord.jump) return n + chord.jump;
  if (!chord.step) return n;
  const steps = scales[scale],
    up = (from, by) =>
      steps[wrap(from + by, steps.length)] +
      12 * Math.floor((from + by) / steps.length) -
      steps[from],
    at = steps.indexOf(wrap(n - root, 12));
  return n + up(Math.max(0, at), chord.step);
}
// A chord's name, such as F or Dm. In shorter scales the chords are too open to be either.
export function chordName(chord, key) {
  const n = moved(60 + key.root, chord, key),
    [third, fifth] = triad(chord.jump ? 60 + key.root : n, key),
    kind = scales[key.scale].length < 7 ? '' : fifth === 6 ? '°' : third === 3 ? 'm' : '';
  return pitchName(n, key) + kind;
}
// The three notes of a chord, as semitones above the home note.
export function tonesOf(chord, key) {
  const at = moved(60 + key.root, chord, key),
    from = at - 60 - key.root;
  return [0, ...triad(chord.jump ? 60 + key.root : at, key)].map(tone => from + tone);
}
// Which note of the home chord a pitch is: 0 the root, 1 the third, 2 the fifth, or -1 for others.
const roleOf = (n, key) =>
  tonesOf(HOME, key).findIndex(tone => wrap(n - key.root - tone, 12) === 0);
// Moves a pitch to its place in another chord, so that a third stays the third. Pitches that are
// not in the home chord move by the scale instead.
export function fitted(n, chord, key) {
  const role = roleOf(n, key);
  return role < 0 ? moved(n, chord, key) : n - tonesOf(HOME, key)[role] + tonesOf(chord, key)[role];
}
// How far above a planet's note the next two notes of the chord are, for its arpeggio. Long notes
// stay in tune with each other this way, where a chord built on each of them would not. A bass
// keeps to the root and the fifth. Null for notes outside the chord.
export function above(p, chord) {
  const key = p.track,
    role = roleOf(p.n, key);
  if (role < 0) return null;
  const tones = tonesOf(chord, key),
    up = by => tones[(role + by) % 3] - tones[role] + (role + by > 2 ? 12 : 0);
  return role === 2 && lowVoices.includes(p.voice) ? [up(1), up(1)] : [up(1), up(2)];
}
// The planets that follow the chords: the harmony and the basses, in any galaxy. In older songs
// a pitched planet among the drums keeps its note.
export const follows = p =>
  jobOf(p) === 'bass' || (jobOf(p) === 'harmony' && (!!p.part || p.track.index === 1));

// ---- Writing a loop ---------------------------------------------------------
// How much each note of the scale is wanted as a chord, counting from the home note. The fourth
// and fifth go home most easily, and the seventh does in minor and modal keys.
const WANTED = { 7: [0, 1, 1, 4, 3, 3, 2], 6: [0, 2, 3, 1, 3, 2], 5: [0, 2, 3, 3, 2] };
const PATTERNS = ['0a', '0a', '0abc', '0abc', '0a0b', '00ab', '0aba'];
const ODD_PATTERNS = ['0ab', 'a0b0', 'abca', '0abcd'];
// How well a chord sits under a melody, from about 1 down to -1. `tune` is a list of pitches and
// how much each is heard. Melody notes in the chord help it, and those a semitone from one of its
// notes hurt twice as much, since the chord goes on sounding under them.
export function fitOf(chord, key, tune) {
  const tones = tonesOf(chord, key),
    total = tune.reduce((sum, [, weight]) => sum + weight, 0);
  if (!total) return 0;
  return (
    tune.reduce((sum, [n, weight]) => {
      const gaps = tones.map(tone => wrap(n - key.root - tone, 12));
      return sum + weight * (gaps.includes(0) ? 1 : gaps.some(g => g === 1 || g === 11) ? -2 : 0);
    }, 0) / total
  );
}
// Theory and the melody set the odds, and `daring` says how often to ignore them.
export function writeChords(key, bpm, daring, { often, pick }, tune = []) {
  const { length } = scales[key.scale],
    // Held chords need a real fifth. Without one they sound sour rather than daring.
    steady = step => triad(60 + moved(key.root, { step }, key), key)[1] === 7,
    odds = (chord, weight) => Math.ceil(weight * 4 * Math.exp(2.5 * fitOf(chord, key, tune))),
    choices = WANTED[length].flatMap((weight, step) =>
      weight && steady(step) ? Array(odds({ step }, weight)).fill(step) : [],
    ),
    used = {},
    chordFor = letter => {
      if (letter === '0') return HOME;
      // A chord from outside the key: a neighbor, or one borrowed from another mode.
      if (often(daring * 20))
        return pick([-2, -2, 3, -4].flatMap(jump => Array(odds({ jump }, 2)).fill({ jump })));
      const fresh = choices.filter(step => !Object.values(used).some(c => c.step === near(step)));
      return { step: near(pick(fresh.length ? fresh : choices)) };
    },
    // Whichever way is shorter, so that chords flow into each other.
    near = step => (step > length / 2 ? step - length : step),
    letters = pick(often(daring * 40) ? ODD_PATTERNS : PATTERNS),
    loop = [...letters].map(letter => (used[letter] ??= chordFor(letter)));
  return {
    loop,
    bars: pick(bpm < 80 ? [1, 2, 2] : [1, 2, 2, 2, 4]),
    // Old notes can ring on into the next chord and rub against it.
    blur: often(daring * 12),
  };
}

// ---- Following it -------------------------------------------------------------
// Which chord it is at a beat. In an arranged song every part starts the loop again, the first
// Main only hints at it, and a build waits on the chord before home, so that the drop comes home.
export class Harmony {
  constructor({ loop, bars, blur = false }) {
    Object.assign(this, { loop, bars, blur });
  }
  at(beat, form) {
    if (!form) return this.pick(this.loop, beat);
    const { name, since, main } = form.at(beat);
    if (['Intro', 'Groove', 'Outro'].includes(name)) return HOME;
    if (name === 'Build') return this.loop.at(-1);
    const hint = (name === 'Main' && !main) || name === 'Breakdown';
    return this.pick(
      hint ? this.loop.slice(0, 2) : this.loop,
      // Parts can begin within a bar, and chords change on the bar.
      beat - Math.floor((since + 0.01) / BAR) * BAR,
    );
  }
  pick(loop, beat) {
    return loop[wrap(Math.floor((beat + 0.01) / (BAR * this.bars)), loop.length)];
  }
  // Where a planet's note is at a beat.
  noteOf(p, beat, form) {
    return follows(p) ? fitted(p.n, this.at(beat, form), p.track) : p.n;
  }
  // The notes over it that its arpeggio can use, or null for a chord of its own.
  over(p, beat, form) {
    return follows(p) ? above(p, this.at(beat, form)) : null;
  }
  // The beats in a span, from just after `from` up to `to`, on which the chord changes.
  changes(from, to, form) {
    const found = [];
    for (let beat = (Math.floor(from / BAR) + 1) * BAR; beat <= to; beat += BAR)
      if (!same(this.at(beat, form), this.at(beat - 0.1, form))) found.push(beat);
    return found;
  }
  // Every note that a planet can be moved to, with the notes over it.
  placesOf(p) {
    if (!follows(p)) return [[p.n]];
    return [HOME, ...this.loop].map(chord => [
      fitted(p.n, chord, p.track),
      above(p, chord) ?? undefined,
    ]);
  }
}
// The harmony of a song. New songs on one chord still keep their long notes to it. Songs written
// by hand are left as they are.
export const harmonyOf = ({ chords, seed }) =>
  chords ? new Harmony(chords) : seed ? new Harmony({ loop: [HOME], bars: 4 }) : null;
