// Pads made from saw, square and triangle waves through a filter that opens and closes. The
// other pitched sounds are stacked from sine waves, in audio.js. No DOM or storage access.

// `waves` are [shape, frequency ratio, cents out of tune, level]. Pairs a little out of tune beat
// slowly against each other, which makes a pad wide.
// `filter` opens from the first to the second and closes to the third, as multiples of the note's
// frequency, reaching its widest at `peak` seconds. `edge` is how much it rings.
// `vowel` is used in place of a filter: [Hz, how narrow, level] for each resonance of a voice.
// `sway` is a slow vibrato: how many a second, and cents.
export const pads = {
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
      ['sawtooth', 1, -6, 0.13],
      ['sawtooth', 1, 7, 0.13],
    ],
    vowel: [
      [560, 2.2, 1],
      [980, 3.5, 0.7],
      [2600, 6, 0.3],
    ],
    sway: [4.7, 7],
  },
};
// The share of its length that a pad is held before it fades, and its level by then.
const HELD = 0.45,
  SETTLED = 0.75;
export const isPad = voice => Object.hasOwn(pads, voice);
export const padLength = voice => pads[voice].length;
// Sounding oscillators, for judging how busy a song is. A filter costs about as much as one.
export const padLoad = voice => {
  const { waves, vowel, length } = pads[voice];
  return (waves.length + (vowel?.length ?? 1)) * length;
};

function filterFor(ctx, { filter, vowel, peak, edge, length }, base, at, into) {
  const input = ctx.createGain();
  if (vowel)
    for (const [hz, narrow, level] of vowel) {
      const resonance = ctx.createBiquadFilter(),
        amount = ctx.createGain();
      resonance.type = 'bandpass';
      resonance.frequency.value = hz;
      resonance.Q.value = narrow;
      amount.gain.value = level;
      input.connect(resonance).connect(amount).connect(into);
    }
  else {
    const low = ctx.createBiquadFilter(),
      // High notes would open it past what is pleasant, and low ones would stay shut.
      hz = times => Math.min(9000, Math.max(220, base * times));
    low.type = 'lowpass';
    low.Q.value = edge;
    low.frequency.value = hz(filter[0]);
    low.frequency.setValueAtTime(hz(filter[0]), at);
    low.frequency.exponentialRampToValueAtTime(hz(filter[1]), at + peak);
    low.frequency.exponentialRampToValueAtTime(hz(filter[2]), at + length);
    input.connect(low).connect(into);
  }
  return input;
}
// Plays a pad into a node. `begin(source, start, end)` starts a source and keeps track of it.
export function playPad(ctx, voice, base, at, scale, into, begin) {
  const pad = pads[voice],
    { attack, length, waves, sway } = pad,
    end = at + length,
    shape = ctx.createGain();
  shape.gain.value = 0;
  shape.gain.setValueAtTime(0, at);
  shape.gain.linearRampToValueAtTime(scale, at + attack);
  shape.gain.linearRampToValueAtTime(scale * SETTLED, at + length * HELD);
  shape.gain.exponentialRampToValueAtTime(0.0001, end);
  shape.connect(into);
  const input = filterFor(ctx, pad, base, at, shape);
  let bend = null;
  if (sway) {
    const slow = ctx.createOscillator();
    bend = ctx.createGain();
    slow.frequency.value = sway[0];
    bend.gain.value = sway[1];
    slow.connect(bend);
    begin(slow, at, end);
  }
  for (const [type, ratio, cents, level] of waves) {
    if (base * ratio >= ctx.sampleRate * 0.47) continue;
    const source = ctx.createOscillator(),
      amount = ctx.createGain();
    source.type = type;
    source.frequency.value = base * ratio;
    source.detune.value = cents;
    bend?.connect(source.detune);
    amount.gain.value = level;
    source.connect(amount).connect(input);
    begin(source, at, end);
  }
}
