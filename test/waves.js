// Synth sounds: saw, square and triangle waves through a filter that moves, and sine waves that
// bend each other. The other pitched sounds are stacked from plain sine waves, in audio.js. No DOM
// or storage access.
import { seeded } from './core.js';

// `waves` are [shape, frequency ratio, cents out of tune, level]. Pairs a little out of tune beat
// slowly against each other, which makes a pad wide.
// `filter` opens from the first to the second and closes to the third, as multiples of the note's
// frequency, reaching its widest at `peak` seconds. `edge` is how much it rings.
// `shut` is when it has closed, if that is before the end.
// `fm` replaces the filter's movement for a bell: [frequency ratio, depth, seconds]. A second sine
// wave bends the first so quickly that it is heard as brightness, which fades.
// `wobble` moves the filter up and down: how many times a second, and cents.
// `held` is the share of its length that a note is held before it fades, and its level by then.
// `vowel` is used in place of a filter: [Hz, how narrow, level] for each resonance of a voice.
// A fourth number in a vowel is the Hz it moves to, as a mouth changes shape.
// `steps` jumps the filter from place to place: how many a second, and multiples of the frequency.
// `noise` is a breath tuned to the note: level, and how narrow.
// `ring` multiplies the sound by a sine wave: [frequency ratio, share], which makes it metallic.
// Whole ratios of the note keep it in tune.
// `dive` starts the note away from its pitch: [cents, seconds to arrive].
// `drive` pushes the sound until it folds over and growls.
// `chop` turns the level up and down: how many times a second, and how far.
// `duty` is the width of a `pulse` wave. A thin one is nasal.
// `sway` is a vibrato: how many a second, cents, and seconds before it is at its widest.
export const synths = {
  27: {
    attack: 0.5,
    length: 6,
    waves: [
      ['sawtooth', 1, -9, 0.06],
      ['sawtooth', 1, 8, 0.06],
      ['sawtooth', 0.5, 3, 0.035],
    ],
    filter: [2, 6, 2.5],
    peak: 1.6,
    edge: 0.7,
  },
  28: {
    attack: 0.35,
    length: 5.6,
    waves: [
      ['square', 1, -5, 0.05],
      ['square', 1, 6, 0.05],
      ['triangle', 0.5, 0, 0.07],
    ],
    filter: [3, 5, 2],
    peak: 0.9,
    edge: 1.2,
  },
  29: {
    attack: 0.6,
    length: 6.2,
    waves: [
      ['triangle', 1, -7, 0.075],
      ['triangle', 1, 7, 0.075],
      ['triangle', 2, 4, 0.022],
      ['sine', 0.5, 0, 0.045],
    ],
    filter: [4, 9, 4],
    peak: 2,
    edge: 0.5,
    sway: [0.6, 5],
  },
  30: {
    attack: 0.7,
    length: 6.4,
    waves: [
      ['sawtooth', 1, -6, 0.05],
      ['sawtooth', 1.5, 5, 0.022],
      ['square', 0.5, 0, 0.035],
    ],
    filter: [1.1, 11, 1.3],
    peak: 2.8,
    edge: 7,
  },
  31: {
    attack: 0.45,
    length: 5.8,
    waves: [
      ['sawtooth', 1, -6, 0.112],
      ['sawtooth', 1, 7, 0.112],
    ],
    vowel: [
      [560, 2.2, 1],
      [980, 3.5, 0.7],
      [2600, 6, 0.3],
    ],
    sway: [4.7, 7],
  },
  // Bright and short: the filter snaps shut.
  32: {
    attack: 0.004,
    length: 1.5,
    held: [0.03, 0.8],
    waves: [
      ['sawtooth', 1, -6, 0.15],
      ['sawtooth', 1, 7, 0.15],
      ['square', 0.5, 0, 0.05],
    ],
    filter: [12, 12, 1.3],
    peak: 0.005,
    shut: 0.45,
    edge: 3,
  },
  // Sings, with a vibrato that arrives late.
  33: {
    attack: 0.03,
    length: 2.2,
    held: [0.4, 0.7],
    waves: [
      ['square', 1, 0, 0.075],
      ['triangle', 1, 5, 0.11],
    ],
    filter: [3, 6, 2.5],
    peak: 0.12,
    edge: 1.5,
    sway: [5.4, 14, 0.7],
  },
  34: {
    attack: 0.003,
    length: 3.6,
    held: [0.01, 0.9],
    waves: [
      ['sine', 1, 0, 0.19],
      ['sine', 1, 4, 0.07],
    ],
    fm: [3.5, 2.6, 1.1],
  },
  // The filter rings and squelches.
  35: {
    attack: 0.004,
    length: 0.9,
    held: [0.3, 0.75],
    waves: [
      ['sawtooth', 1, 0, 0.14],
      ['sine', 0.5, 0, 0.2],
    ],
    filter: [3, 16, 2.2],
    peak: 0.03,
    shut: 0.4,
    edge: 11,
  },
  36: {
    attack: 0.012,
    length: 2.2,
    held: [0.55, 0.8],
    waves: [
      ['sawtooth', 1, -5, 0.07],
      ['square', 1, 6, 0.04],
      ['sine', 0.5, 0, 0.19],
    ],
    filter: [6, 6, 5],
    peak: 0.05,
    edge: 5,
    wobble: [3.2, 1300],
  },
  // Five saws that speak a moment after they start, as brass does.
  37: {
    attack: 0.05,
    length: 2.6,
    held: [0.45, 0.7],
    waves: [
      ['sawtooth', 1, -13, 0.05],
      ['sawtooth', 1, -5, 0.055],
      ['sawtooth', 1, 4, 0.055],
      ['sawtooth', 1, 12, 0.05],
      ['sawtooth', 0.5, 0, 0.03],
    ],
    filter: [1.5, 7.5, 2.5],
    peak: 0.16,
    edge: 1,
  },
  // Air through a tuned gap, with hardly any tone behind it.
  38: {
    attack: 0.9,
    length: 6.2,
    waves: [
      ['sine', 1, 0, 0.05],
      ['sine', 2, 3, 0.012],
    ],
    noise: [1.6, 38],
    sway: [0.3, 9],
  },
  39: {
    attack: 0.003,
    length: 3.8,
    held: [0.01, 0.9],
    waves: [
      ['sine', 1, 0, 0.17],
      ['sine', 2, 3, 0.09],
      ['triangle', 1, -4, 0.06],
    ],
    ring: [5, 0.6],
  },
  // Falls onto its note from an octave above.
  40: {
    attack: 0.003,
    length: 1.8,
    held: [0.05, 0.75],
    waves: [
      ['sawtooth', 1, -8, 0.13],
      ['sawtooth', 1, 8, 0.13],
    ],
    dive: [1200, 0.07],
    filter: [14, 14, 1.5],
    peak: 0.005,
    shut: 0.7,
    edge: 7,
  },
  // A choir whose mouths open from ooh to ahh.
  41: {
    attack: 0.6,
    length: 6,
    waves: [
      ['sawtooth', 1, -10, 0.11],
      ['sawtooth', 1, 9, 0.11],
      ['sawtooth', 0.5, 0, 0.06],
    ],
    vowel: [
      [320, 2.5, 1, 720],
      [800, 4, 0.7, 1200],
      [2300, 6, 0.3, 2700],
    ],
    sway: [4.2, 9, 1.5],
  },
  42: {
    attack: 0.003,
    length: 1.3,
    held: [0.2, 0.6],
    duty: 0.14,
    waves: [
      ['pulse', 1, 0, 0.22],
      ['pulse', 2, 4, 0.03],
    ],
    filter: [18, 18, 6],
    peak: 0.01,
    edge: 0.7,
    sway: [6.5, 18, 0.35],
  },
  // A saw pad whose filter jumps between eight places.
  43: {
    attack: 0.5,
    length: 6,
    waves: [
      ['sawtooth', 1, -8, 0.065],
      ['sawtooth', 1, 8, 0.065],
      ['triangle', 0.5, 0, 0.06],
    ],
    edge: 6,
    steps: [5, [3, 9, 5, 14, 4, 7, 12, 6]],
  },
  44: {
    attack: 0.004,
    length: 1.2,
    held: [0.35, 0.75],
    waves: [
      ['sawtooth', 1, 0, 0.3],
      ['sine', 0.5, 0, 0.36],
    ],
    drive: 5,
    filter: [4, 9, 3],
    peak: 0.04,
    shut: 0.7,
    edge: 2,
  },
  // Saws that flash like a lighthouse.
  45: {
    attack: 0.4,
    length: 6,
    waves: [
      ['sawtooth', 1, -11, 0.07],
      ['sawtooth', 1, 10, 0.07],
      ['sawtooth', 2, 4, 0.02],
      ['sine', 0.5, 0, 0.05],
    ],
    filter: [3, 8, 3],
    peak: 2,
    edge: 1,
    chop: [4, 0.75],
  },
};
// Pads are held the longest.
const HELD = [0.45, 0.75];
export const isSynth = voice => Object.hasOwn(synths, voice);
export const synthLength = voice => synths[voice].length;
// Sounding oscillators, for judging how busy a song is. A filter costs about as much as one.
export const synthLoad = voice => {
  const { waves, vowel, fm, noise, ring, length } = synths[voice],
    filters = fm ? waves.length : (vowel?.length ?? 1);
  return (waves.length + filters + (noise ? 2 : 0) + (ring ? 1 : 0)) * length;
};

// ---- Shared material ----------------------------------------------------------
// Made once for each audio context. The noise is always the same, so that notes can be stored.
const made = new WeakMap();
function once(ctx, name, make) {
  if (!made.has(ctx)) made.set(ctx, new Map());
  const things = made.get(ctx);
  if (!things.has(name)) things.set(name, make());
  return things.get(name);
}
const noiseOf = ctx =>
  once(ctx, 'noise', () => {
    const random = seeded(2026),
      buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate),
      wave = buffer.getChannelData(0);
    for (let i = 0; i < wave.length; i++) wave[i] = random() * 2 - 1;
    return buffer;
  });
const HARMONICS = 48;
const pulseOf = (ctx, duty) =>
  once(ctx, 'pulse' + duty, () => {
    const real = new Float32Array(HARMONICS);
    for (let n = 1; n < HARMONICS; n++) real[n] = Math.sin(Math.PI * n * duty) / n;
    return ctx.createPeriodicWave(real, new Float32Array(HARMONICS));
  });
const foldOf = drive =>
  Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * drive) * 0.26);

function filterFor(ctx, synth, base, at, into, begin) {
  const { filter, vowel, peak, edge, length, shut = length, wobble, steps } = synth,
    input = ctx.createGain();
  if (!filter && !vowel && !steps) input.connect(into);
  else if (vowel)
    for (const [hz, narrow, level, to] of vowel) {
      const resonance = ctx.createBiquadFilter(),
        amount = ctx.createGain();
      resonance.type = 'bandpass';
      resonance.frequency.value = hz;
      resonance.Q.value = narrow;
      if (to) {
        resonance.frequency.setValueAtTime(hz, at);
        resonance.frequency.exponentialRampToValueAtTime(to, at + length * 0.5);
      }
      amount.gain.value = level;
      input.connect(resonance).connect(amount).connect(into);
    }
  else {
    const low = ctx.createBiquadFilter(),
      // High notes would open it past what is pleasant, and low ones would stay shut.
      hz = times => Math.min(9000, Math.max(220, base * times));
    low.type = 'lowpass';
    low.Q.value = edge;
    if (steps) {
      const [rate, places] = steps;
      low.frequency.value = hz(places[0]);
      // Each jump takes a moment, so that it doesn't click.
      for (let k = 0; k < length * rate; k++)
        low.frequency.setTargetAtTime(hz(places[k % places.length]), at + k / rate, 0.012);
    } else {
      low.frequency.value = hz(filter[0]);
      low.frequency.setValueAtTime(hz(filter[0]), at);
      low.frequency.exponentialRampToValueAtTime(hz(filter[1]), at + peak);
      low.frequency.exponentialRampToValueAtTime(hz(filter[2]), at + shut);
    }
    if (wobble) mover(ctx, ...wobble, low.detune, begin, at, at + length);
    input.connect(low).connect(into);
  }
  return input;
}
// A sine wave that moves something else.
function mover(ctx, hz, amount, target, begin, at, end) {
  const slow = ctx.createOscillator(),
    depth = ctx.createGain();
  slow.frequency.value = hz;
  depth.gain.value = amount;
  slow.connect(depth).connect(target);
  begin(slow, at, end);
}
// What the waves pass through on their way to the filter, from the last to the first.
function effectsFor(ctx, { ring, drive, chop }, base, at, end, into, begin) {
  const gain = value => {
    const node = ctx.createGain();
    node.gain.value = value;
    return node;
  };
  if (chop) {
    const [rate, depth] = chop,
      level = gain(1 - depth / 2);
    mover(ctx, rate, depth / 2, level.gain, begin, at, end);
    level.connect(into);
    into = level;
  }
  if (drive) {
    const fold = ctx.createWaveShaper();
    fold.curve = foldOf(drive);
    fold.connect(into);
    into = fold;
  }
  if (ring && base * ring[0] < ctx.sampleRate * 0.4) {
    const [ratio, share] = ring,
      input = gain(1),
      dry = gain(1 - share),
      wet = gain(0);
    mover(ctx, base * ratio, share, wet.gain, begin, at, end);
    input.connect(dry).connect(into);
    input.connect(wet).connect(into);
    into = input;
  }
  return into;
}
// Plays a synth into a node. `begin(source, start, end)` starts a source and keeps track of it.
export function playSynth(ctx, voice, base, at, scale, into, begin) {
  const synth = synths[voice],
    { attack, length, waves, sway, fm, dive, noise, duty, held = HELD } = synth,
    end = at + length,
    shape = ctx.createGain();
  shape.gain.value = 0;
  shape.gain.setValueAtTime(0, at);
  shape.gain.linearRampToValueAtTime(scale, at + attack);
  shape.gain.linearRampToValueAtTime(scale * held[1], at + attack + length * held[0]);
  shape.gain.exponentialRampToValueAtTime(0.0001, end);
  shape.connect(into);
  const filter = filterFor(ctx, synth, base, at, shape, begin),
    input = effectsFor(ctx, synth, base, at, end, filter, begin);
  if (noise) {
    const [level, narrow] = noise,
      air = ctx.createBufferSource(),
      amount = ctx.createGain();
    air.buffer = noiseOf(ctx);
    air.loop = true;
    amount.gain.value = level;
    // Two narrow filters in a row leave only the note.
    let from = air;
    for (let k = 0; k < 2; k++) {
      const gap = ctx.createBiquadFilter();
      gap.type = 'bandpass';
      gap.frequency.value = base;
      gap.Q.value = narrow / (k + 1);
      from = from.connect(gap);
    }
    from.connect(amount).connect(input);
    begin(air, at, end);
  }
  let bend = null;
  if (sway) {
    const slow = ctx.createOscillator();
    bend = ctx.createGain();
    slow.frequency.value = sway[0];
    bend.gain.value = sway[1];
    if (sway[2]) {
      bend.gain.setValueAtTime(0, at);
      bend.gain.linearRampToValueAtTime(sway[1], at + sway[2]);
    }
    slow.connect(bend);
    begin(slow, at, end);
  }
  for (const [type, ratio, cents, level] of waves) {
    if (base * ratio >= ctx.sampleRate * 0.47) continue;
    const source = ctx.createOscillator(),
      amount = ctx.createGain();
    if (type === 'pulse') source.setPeriodicWave(pulseOf(ctx, duty));
    else source.type = type;
    source.frequency.value = base * ratio;
    source.detune.value = cents;
    if (dive) {
      source.detune.setValueAtTime(cents + dive[0], at);
      source.detune.linearRampToValueAtTime(cents, at + dive[1]);
    }
    bend?.connect(source.detune);
    amount.gain.value = level;
    if (fm) {
      const [times, depth, seconds] = fm,
        bender = ctx.createOscillator(),
        bright = ctx.createGain(),
        hz = base * ratio * times;
      bender.frequency.value = hz;
      bright.gain.value = hz * depth;
      bright.gain.setValueAtTime(hz * depth, at);
      bright.gain.exponentialRampToValueAtTime(hz * 0.05, at + seconds);
      bender.connect(bright).connect(source.frequency);
      begin(bender, at, end);
    }
    source.connect(amount).connect(input);
    begin(source, at, end);
  }
}
