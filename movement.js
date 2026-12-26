// How a planet moves away from its written note: arpeggios and octave patterns. No DOM, audio
// or storage access. A planet follows its galaxy unless it has a choice of its own.
import { HIGH, LOW, frac, triad, wrap } from './core.js';

// ---- Octave patterns ------------------------------------------------------
// Append only: saved songs refer to patterns by position. They repeat over a planet's own hits,
// or over every note of its arpeggio. Random rests on the written note half the time and
// otherwise goes one octave up or down. Notes that would leave the range stay where they are.
export const octaves = [
  ['Off', [0]],
  ['Up and back', [0, 1]],
  ['Climb', [0, 1, 2, 1]],
  ['Wave', [0, 1, 0, -1]],
  ['Random', null],
  ['Fall', [1, 0, -1]],
  ['Double bounce', [0, 0, 1, 1]],
  ['Odd spark', [0, 0, 1]],
  ['Five-step drift', [0, 1, 0, -1, 0]],
  ['Pinch', [1, -1, 0]],
  ['Hold and jump', [0, 0, 0, 0, 0, 1, 2, 1]],
  ['Staircase pair', [0, 1, 1, 2]],
  ['Swell', [-1, -1, 0, 1, 0]],
];
const patternOf = p => octaves[p.octave ?? p.track.octave][1];
const shiftInRange = (n, steps) =>
  n + 12 * steps >= LOW && n + 12 * steps <= HIGH ? 12 * steps : 0;
// Random reuses the hit's dice, so a replanned hit keeps its octaves. `k` is the place of a note
// in its arpeggio.
function octaveShift(p, n, count, dice, k) {
  const pattern = patternOf(p),
    pick = frac(dice * (1013.7 + 617.3 * k));
  return shiftInRange(
    n,
    pattern ? pattern[wrap(count, pattern.length)] : pick < 0.5 ? 0 : pick < 0.75 ? 1 : -1,
  );
}

// ---- Arpeggios --------------------------------------------------------------
// The chord on a note has four tones: 0 the note, 1 the third, 2 the fifth, 3 the octave.
// An order is a list of steps, and each step a list of the tones that sound together.
const singly = (...tones) => tones.map(tone => [tone]);
const insideOut = singly(1, 2, 0, 3);
// Reads a number of steps from an order, going around if it is shorter.
const slice = (order, count) => Array.from({ length: count }, (_, k) => order[k % order.length]);
// Append only: saved songs refer to arpeggios by position. The last has no order of its own.
export const arps = [
  ['Off', singly(0)],
  ['Up', singly(0, 1, 2, 3)],
  ['Down', singly(3, 2, 1, 0)],
  ['Up & down', singly(0, 1, 2, 1)],
  ['Outside-in', singly(0, 3, 1, 2)],
  ['Inside-out', insideOut],
  [
    'Dyad pairs',
    [
      [0, 2],
      [1, 3],
    ],
  ],
  ['Top anchor', singly(3, 0, 3, 1, 3, 2)],
  ['Root anchor', singly(0, 1, 0, 2, 0, 3)],
  ['Odd cell (3)', slice(insideOut, 3)],
  ['Odd cell (5)', slice(insideOut, 5)],
  ['Instrument default', null],
];
export const INSTRUMENT_ARP = '11';
export const isArp = id => typeof id === 'string' && Object.hasOwn(arps, id) && id !== 'length';
const orderOf = name => arps.find(arp => arp[0] === name)[1];
// Plucked basses leave out the third, which would muddy the low end.
const rootAndFifth = singly(0, 2, 0, 3),
  pluckedBasses = [18, 19, 35, 44];
// What `Instrument default` means for each pitched instrument, by its ID in songs.js.
// `step` is the time between notes in sixteenths. `gate` is the share of it that a note is held;
// without one, notes ring out. `lift` raises everything an octave. With `advance`, each crossing
// plays only the next step, so the orbit sets the pace and slow sounds blend from hit to hit.
const own = (name, step, more) => ({ order: orderOf(name), step, ...more });
const instrumentArps = {
  0: own('Dyad pairs', 4),
  1: own('Inside-out', 2, { gate: 0.5 }),
  2: own('Dyad pairs', 4, { gate: 1 }),
  3: own('Odd cell (3)', 4, { lift: 12 }),
  4: own('Top anchor', 4, { lift: 12 }),
  5: own('Off', 8),
  6: own('Dyad pairs', 4, { gate: 1 }),
  11: own('Dyad pairs', 4),
  12: own('Inside-out', 2),
  13: own('Odd cell (3)', 2, { lift: 12, gate: 0.5 }),
  14: own('Odd cell (5)', 2),
  15: own('Outside-in', 1),
  16: own('Dyad pairs', 8, { advance: true }),
  17: own('Up', 8, { advance: true }),
  27: own('Up', 8, { advance: true }),
  28: own('Dyad pairs', 8, { advance: true }),
  29: own('Up', 8, { advance: true }),
  30: own('Off', 8),
  31: own('Dyad pairs', 8, { advance: true }),
  38: own('Off', 8),
  39: own('Outside-in', 2),
  40: own('Top anchor', 2),
  41: own('Dyad pairs', 8, { advance: true }),
  42: own('Up', 1, { gate: 1 }),
  43: own('Up', 8, { advance: true }),
  44: { order: rootAndFifth, step: 2, gate: 0.75 },
  45: own('Dyad pairs', 8, { advance: true }),
  32: own('Up & down', 1),
  33: own('Off', 8),
  34: own('Odd cell (5)', 2),
  35: { order: rootAndFifth, step: 1, gate: 0.75 },
  36: own('Off', 8),
  37: own('Dyad pairs', 4, { gate: 1 }),
  18: { order: rootAndFifth, step: 2, gate: 0.5 },
  19: { order: rootAndFifth, step: 1, gate: 0.5 },
  25: own('Outside-in', 2),
  26: own('Top anchor', 2, { lift: 12, gate: 0.5 }),
};
export function arpOf(p) {
  const id = p.arp ?? p.track.arp;
  if (id === INSTRUMENT_ARP) return instrumentArps[p.voice] ?? { order: orderOf('Off'), step: 1 };
  const [name, order] = arps[id];
  return {
    order: name === 'Root anchor' && pluckedBasses.includes(p.voice) ? rootAndFifth : order,
    step: 1,
  };
}

// Whether each crossing plays several notes in turn, so that an octave pattern has a choice of
// moving with the crossing or with the note.
const playsRun = p => {
  const { order, advance } = arpOf(p);
  return order.length > 1 && !advance;
};
const hasPattern = p => (p.octave ?? p.track.octave) > 0;
// Moving with each note differs only when a pattern meets an arpeggio.
export const canMoveEachNote = p => hasPattern(p) && playsRun(p);
// A planet's own pattern brings its own way of moving.
const movesEachNote = p => (p.octave === null || p.octave === undefined ? p.track : p).eachNote;

// `over` is the two notes to use above it, when the song's chord decides them.
const chord = (p, n, over) => [0, ...(over ?? triad(n, p.track)), 12];
const liftOf = (n, lift = 0) => shiftInRange(n, lift / 12);
// Everything that crossing `i` of a pitched planet plays. `at` and `length` are in sixteenths at
// the galaxy's tempo, and a missing length lets the note ring. `shift` is the octave pattern's
// share of the pitches, in semitones. `n` is the note it starts from, when a chord has moved it.
// Where high notes stop being a sparkle, near the top of a piano's comfortable range.
export const CEILING = 84;
// The highest note that a planet can reach, with its arpeggio and its octaves.
export const reachOf = p =>
  Math.max(
    ...Array.from({ length: 12 }, (_, i) => i).flatMap(i =>
      [0.1, 0.5, 0.9].flatMap(dice => phrase(p, i, dice).flatMap(step => step.pitches)),
    ),
  );
export function phrase(p, i = 0, dice = 0, n = p.n, over = null) {
  const { order, step, gate, lift, advance } = arpOf(p),
    tones = chord(p, n, over),
    base = n + liftOf(n, lift),
    steps = advance ? [order[wrap(i, order.length)]] : order,
    each = movesEachNote(p) && steps.length > 1;
  return steps.map((together, k) => {
    const shift = octaveShift(p, base, each ? i * steps.length + k : i, dice, each ? k : 0);
    return {
      at: k * step,
      shift,
      pitches: together.map(tone => base + shift + tones[tone]),
      length: gate && gate * step,
    };
  });
}
// Whether a planet's phrases follow on from each other rather than starting over.
export const advances = p => !!arpOf(p).advance;
// How far above the written note a planet's arpeggio reaches, before any octave moves.
export function reach(p, n = p.n, over = null) {
  const tones = chord(p, n, over);
  return [...new Set(arpOf(p).order.flat())].map(tone => tones[tone]);
}
// Every pitch that a planet can play.
export function pitchesOf(p, n = p.n, over = null) {
  const base = n + liftOf(n, arpOf(p).lift),
    shifts = (patternOf(p) ?? [0, 1, -1]).map(steps => shiftInRange(base, steps));
  return [...new Set(shifts.flatMap(shift => reach(p, n, over).map(tone => base + shift + tone)))];
}

// How visible an octave arrow is: full until 6 o'clock, gone by 11, the next hit at 12.
export const arrowFade = turn => Math.min(1, Math.max(0, (11 / 12 - frac(turn)) / (11 / 12 - 0.5)));
