// Pure musical rules and transport math. No DOM, audio or storage access.
export const LOW = 24,
  HIGH = 96,
  SNAP = 1e-6;
export const scales = {
  Major: [0, 2, 4, 5, 7, 9, 11],
  'Natural minor': [0, 2, 3, 5, 7, 8, 10],
  'Major pentatonic': [0, 2, 4, 7, 9],
  'Minor pentatonic': [0, 3, 5, 7, 10],
  Blues: [0, 3, 5, 6, 7, 10],
  Dorian: [0, 2, 3, 5, 7, 9, 10],
  'Harmonic minor': [0, 2, 3, 5, 7, 8, 11],
  Chromatic: Array.from({ length: 12 }, (_, i) => i),
};
const mod = (n, m) => ((n % m) + m) % m;
// Random numbers from 0 to 1 that repeat for the same seed.
export const seeded = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const frac = x => mod(x, 1),
  wrap = mod;
export const frequency = n => 440 * 2 ** ((n - 69) / 12);

// Spelling. Each scale borrows one letter per step from a seven-note parent.
const letters = 'CDEFGAB',
  naturals = [0, 2, 4, 5, 7, 9, 11];
const parents = {
  'Major pentatonic': 'Major',
  'Minor pentatonic': 'Natural minor',
  Blues: 'Natural minor',
  'Harmonic minor': 'Natural minor',
};
const mark = a => (a < 0 ? '♭'.repeat(-a) : '♯'.repeat(a));
const spellings = new Map();
function spelling({ root, scale }) {
  const id = root + scale;
  if (spellings.has(id)) return spellings.get(id);
  const letterize = (l, steps) =>
    steps.map((s, i) => {
      const j = (l + i) % 7;
      return [j, mod(root + s - naturals[j] + 6, 12) - 6];
    });
  let best = null,
    score = 99;
  if (scale !== 'Chromatic')
    for (let l = 0; l < 7; l++) {
      const names = letterize(l, scales[parents[scale] ?? scale]),
        n = names.reduce((a, [, b]) => a + Math.abs(b), 0);
      if (Math.abs(names[0][1]) < 2 && n < score) {
        best = names;
        score = n;
      }
    }
  const flat = !!best?.some(([, a]) => a < 0),
    table = [];
  for (let pc = 0; pc < 12; pc++) {
    const j = naturals.indexOf(pc);
    table[pc] =
      j >= 0 ? [j, 0] : flat ? [naturals.indexOf(pc + 1), -1] : [naturals.indexOf(pc - 1), 1];
  }
  const place = ([j, a]) => (table[mod(naturals[j] + a, 12)] = [j, a]);
  best?.forEach(place);
  if (best && scale === 'Harmonic minor') place(letterize(best[0][0], scales[scale])[6]);
  if (best && scale === 'Blues') place([best[4][0], best[4][1] - 1]);
  spellings.set(id, table);
  return table;
}
const plain = { root: 0, scale: 'Chromatic' };
export function pitchName(pc, key = plain) {
  const [j, a] = spelling(key)[mod(pc, 12)];
  return letters[j] + mark(a);
}
export function noteName(n, key = plain) {
  const [j, a] = spelling(key)[mod(n, 12)];
  return letters[j] + mark(a) + (Math.floor((n - a) / 12) - 1);
}
export const keyName = k =>
  pitchName(k.root, k) + ' ' + (k.scale === 'Natural minor' ? 'minor' : k.scale.toLowerCase());
export const pitchSet = k => scales[k.scale].map(d => (k.root + d) % 12);

// Seven-note scales stack thirds by scale degree. Pentatonic, blues, chromatic and
// outside roots take the first scale tones at least 3 and 7 semitones above the note.
export function triad(n, { root, scale }) {
  const steps = scales[scale],
    i = steps.indexOf(mod(n - root, 12));
  if (steps.length === 7 && i >= 0) return [2, 4].map(k => mod(steps[(i + k) % 7] - steps[i], 12));
  return [3, 7].map(least => {
    let j = least;
    while (!steps.includes(mod(n + j - root, 12))) j++;
    return j;
  });
}
export function arpeggio(n, track) {
  if (track.arp === '0') return [0];
  const [third, fifth] = triad(n, track);
  return track.arp === '1'
    ? [0, third, fifth, 12]
    : track.arp === '2'
      ? [12, fifth, third, 0]
      : [0, third, fifth, third];
}

// How visible an octave arrow is: full until 6 o'clock, gone by 11, the next hit at 12.
export const arrowFade = turn => Math.min(1, Math.max(0, (11 / 12 - frac(turn)) / (11 / 12 - 0.5)));
// Octave patterns repeat over a planet's own hits. Random rests on the written note half
// the time and otherwise goes one octave up or down. It reuses the hit's dice, so a
// replanned hit keeps its octave. Notes that would leave the range stay where they are.
export const octaves = [
  ['Off', [0]],
  ['Up and back', [0, 1]],
  ['Climb', [0, 1, 2, 1]],
  ['Wave', [0, 1, 0, -1]],
  ['Random', null],
];
export function octaveShift(p, i, dice) {
  const pattern = octaves[p.track.octave][1],
    pick = frac(dice * 1013.7);
  return shiftInRange(
    p,
    pattern ? pattern[mod(i, pattern.length)] : pick < 0.5 ? 0 : pick < 0.75 ? 1 : -1,
  );
}
const shiftInRange = (p, steps) =>
  p.n + 12 * steps >= LOW && p.n + 12 * steps <= HIGH ? 12 * steps : 0;
// Every shift a planet's pattern can give it.
export const octaveShifts = p => [
  ...new Set((octaves[p.track.octave][1] ?? [0, 1, -1]).map(steps => shiftInRange(p, steps))),
];

// Six notes from two octaves of a scale, in the octave nearest the wanted register.
export function scaleNotes({ root, scale }, center, random) {
  const steps = scales[scale];
  let base = 36 + root;
  while (base + 18 <= center && base + 36 <= HIGH) base += 12;
  while (base + 6 > center && base - 12 >= LOW) base -= 12;
  const pool = [...steps, ...steps.map(x => x + 12), 24].map(x => x + base);
  return random
    ? Array.from({ length: 6 }, () => pool.splice(Math.floor(random() * pool.length), 1)[0]).sort(
        (a, b) => b - a,
      )
    : Array.from({ length: 6 }, (_, i) => pool[Math.round(((5 - i) * (pool.length - 1)) / 5)]);
}

// Whether every pitch can move together. `drift` is how far the song is from where it began.
export const canShift = (notes, by, drift = 0) =>
  notes.length > 0 &&
  Math.abs(drift + by) < 12 &&
  notes.every(n => n + by >= LOW && n + by <= HIGH);
export function compareNotes(notes, home) {
  const unique = [...new Set(notes.map(n => mod(n, 12)))],
    outside = unique.filter(n => !home.includes(n));
  return { outside, count: unique.length, shared: unique.length - outside.length };
}

// The planets of a galaxy that can sound.
export const heardPlanets = track =>
  track.mute || !track.level ? [] : track.planets.filter(p => p.on && p.chance && p.level);

export function shouldPlay(p, random = Math.random) {
  if (!p.on || p.track.mute) return false;
  if (p.chance === 100) return true;
  return p.chance > 0 && random() * 100 < p.chance;
}
export const chancePatterns = [
  [
    [65, 75, 80, 85, 90, 100],
    [35, 45, 50, 60, 70, 90],
  ],
  [
    [60, 65, 75, 80, 95, 100],
    [25, 35, 45, 55, 80, 100],
  ],
  [
    [55, 100, 90, 70, 40, 30],
    [30, 100, 75, 45, 20, 15],
  ],
];

// Galaxy tempos that share a beat with the ensemble.
export const ratios = [
  [1, 4, '¼×'],
  [1, 3, '⅓×'],
  [1, 2, '½×'],
  [2, 3, '⅔×'],
  [3, 4, '¾×'],
  [1, 1, '1×'],
  [4, 3, '1⅓×'],
  [3, 2, '1½×'],
  [2, 1, '2×'],
  [3, 1, '3×'],
  [4, 1, '4×'],
];
export const ratioOf = track => ratios.find(([n, d]) => n * track.den === d * track.num);

const gcd = (a, b) => (b ? gcd(b, a % b) : a);
// Ensemble beats until every orbit repeats: lcm of numerators over gcd of denominators.
export function loopBeats(tracks) {
  let top = 1n,
    bottom = 0n;
  for (const track of tracks)
    for (const p of track.planets) {
      const n = BigInt(p.period * track.den),
        d = BigInt(track.num),
        g = gcd(n, d);
      top = (top / gcd(top, n / g)) * (n / g);
      bottom = gcd(bottom, d / g);
    }
  return Number(top) / Number(bottom);
}

// The only musical clock. A planet's `pos` counts orbits at time t0; it sounds each time
// `pos` reaches a whole number, so crossing times are calculated rather than observed.
export class Transport {
  constructor(tracks) {
    Object.assign(this, {
      tracks,
      bpm: 78,
      t0: 0,
      beats: 0,
      total: 0,
      cycle: 1,
      last: -1,
      skipped: 0,
    });
  }
  get planets() {
    return this.tracks.flatMap(track => track.planets);
  }
  rate(track) {
    return (this.bpm * track.num) / track.den;
  }
  speed(p) {
    return this.rate(p.track) / (60 * p.period);
  }
  at(p, t) {
    return p.held ? p.pos : p.pos + Math.max(0, t - this.t0) * this.speed(p);
  }
  // Like `at`, but also looks back past t0, for a picture that follows late speakers.
  seen(p, t) {
    return p.held ? p.pos : p.pos + (t - this.t0) * this.speed(p);
  }
  place(p, phase) {
    p.pos = p.done + frac(phase);
    p.next = p.done + 1;
    p.queue = [];
    p.dice = {};
  }
  // Loads positions and starts a new loop.
  reset() {
    for (const p of this.planets) {
      p.done = 0;
      p.held = false;
      this.place(p, p.phase);
    }
    this.last = -1;
    this.newLoop();
  }
  newLoop() {
    this.cycle = loopBeats(this.tracks);
    this.beats = 0;
  }
  remaining(t) {
    return (
      ((this.cycle - ((this.beats + (Math.max(0, t - this.t0) * this.bpm) / 60) % this.cycle)) *
        60) /
      this.bpm
    );
  }
  // Moves the reference to t. Hits after t may be scheduled again with the same dice.
  resync(t) {
    const dt = Math.max(0, t - this.t0) / 60;
    this.total += dt * this.bpm;
    for (const track of this.tracks) track.beat += dt * this.rate(track);
    this.beats = (this.beats + (Math.max(0, t - this.t0) * this.bpm) / 60) % this.cycle;
    for (const p of this.planets) {
      p.pos = this.at(p, t);
      for (const q of p.queue)
        if (q.t <= t) p.done = q.i;
        else p.dice[q.i] = q.r;
      p.queue = [];
      p.next = p.done + 1;
    }
    this.t0 = Math.max(t, this.t0);
  }
  // Moves everything on to t in silence. Crossings on the way are over, not missed.
  settle(t) {
    this.resync(t);
    for (const p of this.planets) {
      p.done = Math.max(p.done, Math.floor(p.pos + 1e-9));
      p.next = p.done + 1;
      p.dice = {};
    }
  }
  // Every crossing up to `until`, once each. Crossings already missed are skipped.
  crossings(now, until, random = Math.random) {
    const found = [];
    for (const p of this.planets) {
      if (p.held) continue;
      const speed = this.speed(p),
        time = i => this.t0 + (i - p.pos) / speed;
      while (p.queue[0]?.t <= now) p.done = p.queue.shift().i;
      if (time(p.next) < now) {
        const next = Math.max(p.next, Math.floor(this.at(p, now)) + 1);
        this.skipped += next - p.next;
        p.next = next;
        p.done = Math.max(p.done, next - 1);
      }
      for (let t; (t = time(p.next)) <= until; p.next++) {
        const r = p.dice[p.next] ?? random();
        delete p.dice[p.next];
        const hit = { p, i: p.next, t, r };
        p.queue.push(hit);
        found.push(hit);
      }
    }
    found.sort((a, b) => a.t - b.t);
    for (const h of found) {
      if (Math.abs(h.t - this.last) < SNAP) h.t = this.last;
      this.last = h.t;
    }
    return found;
  }
  // Sets a galaxy to a ratio of the ensemble and moves it, as a whole, to the matching
  // place in a four-beat bar. `total` and `track.beat` count beats since the song began.
  align(track, num, den) {
    track.num = num;
    track.den = den;
    const shift = mod((this.total * num) / den - track.beat + 2, 4) - 2;
    track.beat += shift;
    if (Math.abs(shift) > 1e-9)
      for (const p of track.planets) {
        p.pos += shift / p.period;
        p.done = Math.max(p.done, Math.floor(p.pos + 1e-9));
        p.next = p.done + 1;
        p.queue = [];
        p.dice = {};
      }
  }
  // The next ratio up or down. Same return values as step().
  match(track, delta) {
    const now = track.num / track.den,
      list = delta > 0 ? ratios : [...ratios].reverse();
    const next = list.find(([n, d]) => (n / d - now) * delta > 1e-9);
    if (!next || (this.bpm * next[0]) / next[1] < 10 || (this.bpm * next[0]) / next[1] > 320)
      return [track];
    this.align(track, next[0], next[1]);
    this.newLoop();
    return null;
  }
  // Brings every galaxy to a shared beat, using the nearest plain halving or doubling
  // for tempos that are not already a listed ratio.
  matchAll() {
    for (const track of this.tracks) {
      const now = Math.log2(track.num / track.den),
        near = [
          [1, 4],
          [1, 2],
          [1, 1],
          [2, 1],
          [4, 1],
        ]
          .filter(([n, d]) => (this.bpm * n) / d >= 10 && (this.bpm * n) / d <= 320)
          .sort(
            (a, b) =>
              Math.abs(Math.log2(a[0] / a[1]) - now) - Math.abs(Math.log2(b[0] / b[1]) - now),
          )[0];
      const [n, d] = ratioOf(track) ?? near;
      this.align(track, n, d);
    }
    this.newLoop();
  }
  // One BPM up or down for a galaxy, or the whole ensemble in proportion.
  // Returns the galaxies that prevent the change, or null when it was made.
  step(track, delta) {
    if (track) {
      const shown = Math.round(this.rate(track) * 10) / 10,
        next = delta > 0 ? Math.floor(shown) + 1 : Math.ceil(shown) - 1;
      if (next < 10 || next > 320) return [track];
      track.num = next;
      track.den = this.bpm;
      this.newLoop();
      return null;
    }
    const next = this.bpm + delta;
    if (next < 40 || next > 160) return [];
    const stuck = this.tracks.filter(x => next * x.num < 10 * x.den || next * x.num > 320 * x.den);
    if (stuck.length) return stuck;
    this.beats %= this.cycle;
    this.bpm = next;
    return null;
  }
}
