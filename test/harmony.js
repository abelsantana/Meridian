// Chords that move under a song. The melody stays where it is, and the bass and the harmony
// planets go from chord to chord. No DOM, audio or storage access.
import { pitchName, scales, triad, wrap } from './core.js';
import { isDrum, lowVoices } from './songs.js';

const BAR = 4;
export const HOME = { step: 0 };
// A chord is how far everything moves from the home chord: `step` counts notes of the scale, and
// `jump` counts semitones, which can leave the key.
const same = (a, b) => a.step === b.step && a.jump === b.jump;

// Moves a pitch with a chord. Notes outside the scale move as far as its root does.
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
// The planets that follow the chords: Andromeda's, and basses anywhere.
export const follows = p =>
  !isDrum(p.voice) && (p.track.index === 1 || lowVoices.includes(p.voice));

// ---- Writing a loop ---------------------------------------------------------
// How much each note of the scale is wanted as a chord, counting from the home note. The fourth
// and fifth go home most easily, and the seventh does in minor and modal keys.
const WANTED = { 7: [0, 1, 1, 4, 3, 3, 2], 6: [0, 2, 3, 1, 3, 2], 5: [0, 2, 3, 3, 2] };
const PATTERNS = ['0a', '0a', '0abc', '0abc', '0a0b', '00ab', '0aba'];
const ODD_PATTERNS = ['0ab', 'a0b0', 'abca', '0abcd'];
// Theory sets the odds and `daring` says how often to ignore them.
export function writeChords(key, bpm, daring, { often, pick }) {
  const { length } = scales[key.scale],
    // A chord on a note with a diminished fifth is unstable, so only daring songs visit it.
    steady = step => triad(60 + moved(key.root, { step }, key), key)[1] !== 6,
    choices = WANTED[length].flatMap((weight, step) =>
      steady(step) || often(daring * 40) ? Array(weight).fill(step) : [],
    ),
    used = {},
    chordFor = letter => {
      if (letter === '0') return HOME;
      // A chord from outside the key: a neighbor, or one borrowed from another mode.
      if (often(daring * 35)) return { jump: pick([-2, -2, 3, -4, 1, -1, 6]) };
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
    blur: often(15 + daring * 40),
  };
}

// ---- Following it -------------------------------------------------------------
// Which chord it is at a beat. In an arranged song every part starts the loop again, the first
// Main only hints at it, and a build waits on the chord before home, so that the drop comes home.
export class Harmony {
  constructor({ loop, bars, blur }) {
    Object.assign(this, { loop, bars, blur });
  }
  at(beat, form) {
    if (!form) return this.pick(this.loop, beat);
    const { name, since, main } = form.at(beat);
    if (['Intro', 'Groove', 'Outro'].includes(name)) return HOME;
    if (name === 'Build') return this.loop.at(-1);
    const hint = (name === 'Main' && !main) || name === 'Breakdown';
    return this.pick(hint ? this.loop.slice(0, 2) : this.loop, beat - since);
  }
  pick(loop, beat) {
    return loop[wrap(Math.floor((beat + 0.01) / (BAR * this.bars)), loop.length)];
  }
  // Where a planet's note is at a beat.
  noteOf(p, beat, form) {
    return follows(p) ? moved(p.n, this.at(beat, form), p.track) : p.n;
  }
  // The beats in a span, from just after `from` up to `to`, on which the chord changes.
  changes(from, to, form) {
    const found = [];
    for (let beat = (Math.floor(from / BAR) + 1) * BAR; beat <= to; beat += BAR)
      if (!same(this.at(beat, form), this.at(beat - 0.1, form))) found.push(beat);
    return found;
  }
  // Every note that a planet can be moved to.
  placesOf(p) {
    return follows(p) ? this.loop.map(chord => moved(p.n, chord, p.track)) : [p.n];
  }
}
