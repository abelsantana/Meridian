// Finishes a new song: picks the one thing that makes it special, then rests planets until it
// has room to breathe. Everything that decides how busy a new song may be is in this file.
import {
  CEILING,
  INSTRUMENT_ARP,
  arps,
  canMoveEachNote,
  octaves,
  phrase,
  reachOf,
} from './movement.js';
import { instruments, isDrum, isPad, isPitched, lowVoices } from './songs.js';

// The most notes a second that a song's fullest bar should have, by mood.
export const ROOM = { calm: 5, steady: 7, bright: 8.5 };
// Drums keep the pulse, so they crowd a song less than melodies do.
const DRUM_WEIGHT = 0.5;
// Bars looked at. Slow orbits need a while to meet.
const BARS = 16;
// Every galaxy keeps at least this many planets on, so that it keeps its part.
const LEAST = 3;
const MOST_RESTING = 5;
// Stars tried before a song goes without one.
const TRIES = 6;
// How many songs in a hundred have a bass line, among those with a bass that suits one.
const BASS_LINES = 65;
// How many songs in a hundred leave their whole melody to chance, and the chances it gets.
const LOOSE = 30,
  MAYBE = [45, 55, 65, 75];

// How much a planet adds to each bar on average, given its hit chance.
function shares(p, track) {
  const bars = Array(BARS).fill(0),
    speed = track.num / track.den,
    planet = { ...p, track },
    steps = isDrum(p.voice) ? null : phrase(planet),
    weight = (p.chance / 100) * (steps ? 1 : DRUM_WEIGHT);
  for (let turn = 1 - p.phase; ; turn++) {
    const beat = (turn * p.period) / speed;
    if (beat >= BARS * 4) return bars;
    for (const { at, pitches } of steps ?? [{ at: 0, pitches: [0] }]) {
      const bar = Math.floor((beat + at / 4 / speed) / 4);
      // The next crossing starts an arpeggio over.
      if (at / 4 < p.period && bar < BARS) bars[bar] += weight * pitches.length;
    }
  }
}
// The planets that are on, the fullest bar's share of each, and that bar's notes a second.
function fullest({ bpm, parts }) {
  const planets = parts.flatMap(track =>
      track.notes.filter(p => p.on).map(p => ({ p, bars: shares(p, track) })),
    ),
    totals = Array.from({ length: BARS }, (_, i) => planets.reduce((sum, x) => sum + x.bars[i], 0)),
    most = Math.max(...totals),
    bar = totals.indexOf(most);
  return {
    perSecond: (most * bpm) / 240,
    share: new Map(planets.map(({ p, bars }) => [p, bars[bar]])),
  };
}
export const busiest = song => fullest(song).perSecond;

// ---- The heartbeat and the riff ---------------------------------------------
const KICK = instruments.indexOf('Kick');
const firstKick = drums => drums.notes.find(p => p.voice === KICK);
// At least two kicks a bar, even when the drums run slower than the song.
function steadyKick([, , drums]) {
  const kick = firstKick(drums);
  while (kick.period > 1 && (4 * drums.num) / drums.den / kick.period < 2) kick.period /= 2;
}
const gcd = (a, b) => (b ? gcd(b, a % b) : a),
  together = periods => periods.reduce((a, b) => (a * b) / gcd(a, b));
// The three melody planets that come back around together soonest, so that they make a tune a
// listener can follow. The innermost one repeats too often to be part of it.
function riffOf([melody]) {
  const [, ...rest] = melody.notes,
    threes = rest.flatMap((a, i) =>
      rest.slice(i + 1).flatMap((b, j) => rest.slice(i + j + 2).map(c => [a, b, c])),
    ),
    length = three => together(three.map(p => p.period));
  return threes.reduce((best, three) => (length(three) < length(best) ? three : best));
}

// A high note that never misses wears a listener out, so in most songs the top of the melody is a
// sparkle: seldom, and a little softer.
const SPARKLE = [15, 20, 25, 30, 35, 40];
const topOf = ({ notes }) => notes.reduce((top, p) => (p.n > top.n ? p : top));
function softenTop([melody], { pick }) {
  const top = topOf(melody);
  top.chance = Math.min(top.chance, pick(SPARKLE));
  top.level = Math.round(top.level * 85) / 100;
  return top;
}
// Octave jumps go first, and then the arpeggio, from any planet that they take too high.
function lowerCeiling([track]) {
  const tooHigh = p => reachOf({ ...p, track }) > CEILING;
  for (const p of track.notes) {
    if (tooHigh(p)) Object.assign(p, { octave: 0, eachNote: false });
    if (tooHigh(p)) p.arp = '0';
  }
}

// Shapes that a tune can follow, from 0 to 1 over its length. Rising and falling back is the most
// familiar, so it comes up most.
const arch = x => Math.sin(Math.PI * x),
  shapes = [arch, arch, arch, x => x, x => 1 - x, x => 1 - arch(x)];
// Gives the riff the pitches that follow a shape best, and swaps the others around. Daring songs
// can leave them where chance put them, or keep one wrong note, which repeats until it is right.
function shapeRiff(parts, daring, { often, pick }, shining) {
  const [melody] = parts,
    riff = riffOf(parts),
    loop = together(riff.map(p => p.period)),
    hits = riff
      .flatMap((p, who) =>
        Array.from({ length: loop / p.period }, (_, k) => ({
          who,
          at: (k + 1 - p.phase) * p.period,
        })),
      )
      .sort((a, b) => a.at - b.at),
    shape = pick(shapes);
  if (!often(daring * 50)) {
    const pitches = melody.notes.map(p => p.n),
      low = Math.min(...pitches),
      span = Math.max(1, Math.max(...pitches) - low),
      miss = three =>
        hits.reduce(
          (sum, { who, at }) => sum + ((three[who] - low) / span - shape(at / loop)) ** 2,
          0,
        ),
      // The highest two are left for the planets that come and go.
      steady = shining ? pitches : [...pitches].sort((a, b) => a - b).slice(0, 4),
      threes = steady.flatMap((a, i) =>
        steady.flatMap((b, j) =>
          steady.flatMap((c, k) => (i !== j && j !== k && i !== k ? [[a, b, c]] : [])),
        ),
      ),
      best = threes.reduce((a, b) => (miss(b) < miss(a) ? b : a)),
      left = [...pitches];
    for (const n of best) left.splice(left.indexOf(n), 1);
    for (const p of melody.notes) p.n = riff.includes(p) ? best[riff.indexOf(p)] : left.shift();
  }
  // However the notes fell, the top one stays out of the riff.
  const top = topOf(melody);
  if (!shining && riff.includes(top)) {
    const other = pick(melody.notes.filter(p => !riff.includes(p)));
    [top.n, other.n] = [other.n, top.n];
  }
  if (often(daring * 40)) pick(riff).n += pick([-1, 1]);
}
// The bars that the riff takes to come around, as 1, 2 or 4.
function riffBars(parts) {
  const [{ num, den }] = parts,
    beats = (together(riffOf(parts).map(p => p.period)) * den) / num;
  return [1, 2, 4].find(bars => beats <= bars * 4) ?? 4;
}

// ---- What makes it special ------------------------------------------------
const everyArp = Object.keys(arps).slice(1),
  everyPattern = octaves.map((pattern, i) => i).slice(1),
  dips = i => !octaves[i][1] || octaves[i][1].some(step => step < 0);
// Returns the planets that carry it, which never rest. `fast` lists the galaxies at more than the
// song's own speed, where an arpeggio would be a blur.
function addStar(song, fast, funky, { often, pick, some }) {
  const calm = [0, 1].filter(i => !fast.includes(i)),
    // Slower planets have longer orbits, which leave room for an arpeggio.
    soloists = calm
      .flatMap(i => song.parts[i].notes)
      .filter(p => p.period >= 4 && !lowVoices.includes(p.voice) && !isPad(p)),
    pickArp = () => (often(40) ? INSTRUMENT_ARP : pick(everyArp)),
    arpeggiate = (target, id) => {
      target.arp = id;
      target.level *= 0.8;
    };
  const stars = {
    none: () => [],
    galaxyArp() {
      const track = song.parts[pick(calm)];
      arpeggiate(track, pickArp());
      if (often(40)) track.octave = pick(everyPattern);
      return track.notes.slice(0, 3);
    },
    soloArp() {
      const chosen = some(soloists, Math.min(soloists.length, pick([1, 1, 2])));
      for (const p of chosen) {
        arpeggiate(p, pickArp());
        if (often(50)) p.octave = pick(everyPattern);
      }
      return chosen;
    },
    pattern() {
      const track = song.parts[pick([0, 1])];
      track.octave = pick(everyPattern);
      return track.notes.slice(0, 2);
    },
  };
  const choices = ['none', 'pattern', 'pattern'];
  if (calm.length) choices.push('galaxyArp');
  if (soloists.length) choices.push('soloArp', 'soloArp');
  const star = pick(choices),
    carriers = stars[star]();
  // One small extra, unless a galaxy already runs at its own speed or the bass is busy.
  const spare = soloists.filter(p => p.arp === null && p.octave === null),
    even = song.parts.every(track => track.num === track.den);
  if (even && !funky && star !== 'none' && spare.length && often(35)) {
    const extra = pick(spare);
    extra.octave = pick(everyPattern);
    carriers.push(extra);
  }
  for (const track of song.parts) {
    track.eachNote = !!track.octave && often(65);
    for (const p of track.notes) {
      // A bass below its written note is felt more than heard, so it stays put.
      if (track.octave && dips(track.octave) && lowVoices.includes(p.voice)) p.octave = 0;
      p.eachNote = p.octave !== null && canMoveEachNote({ ...p, track }) && often(65);
    }
  }
  return carriers;
}

// ---- The bass line ----------------------------------------------------------
const PLUCK = instruments.indexOf('Pluck bass'),
  PULSE = instruments.indexOf('Pulse bass'),
  ACID = instruments.indexOf('Acid bass'),
  FUZZ = instruments.indexOf('Fuzz bass'),
  arpId = name => String(arps.findIndex(arp => arp[0] === name)),
  // Jumps that only go up, since a bass much lower would hardly be heard.
  jumps = ['Up and back', 'Double bounce', 'Odd spark', 'Staircase pair'].map(name =>
    octaves.findIndex(pattern => pattern[0] === name),
  );
const lowestOf = ({ notes }) => notes.reduce((low, p) => (p.n <= low.n ? p : low));
// Turns the lowest bass into a line that moves: root, fifth and octave, in quick short notes that
// start on the beat and leave a gap to breathe. It keeps its sound, which has to be a quick one.
const canRun = ([, harmony]) => [PLUCK, PULSE, ACID, FUZZ].includes(lowestOf(harmony).voice);
function addBassLine([, harmony], mood, { often, pick }) {
  const bass = lowestOf(harmony);
  Object.assign(bass, {
    arp: pick([INSTRUMENT_ARP, INSTRUMENT_ARP, arpId('Root anchor')]),
    period: pick(mood === 'bright' ? [2, 4] : [4]),
    // A hair before the meridian, so that it lands on the first beat.
    phase: 1 - 1e-9,
    chance: 100,
    level: 1,
  });
  if (often(60)) Object.assign(bass, { octave: pick(jumps), eachNote: true });
}

// ---- Who rests ------------------------------------------------------------
// The planets a song would fall apart without: the riff, the lowest bass, and the kick, backbeat
// and ticking that keep the pulse.
const pillars = ([melody, harmony, drums]) => [
  ...riffOf([melody]),
  firstKick(drums),
  drums.notes[0],
  drums.notes[2],
  lowestOf(harmony),
];
// Planets switched off at the start are still there for anyone who wants to bring them in.
// At least `held` of them rest, and more if it takes that to make room.
function restPlanets(song, room, carriers, { some }, held) {
  const keep = new Set([...pillars(song.parts), ...carriers]),
    free = () =>
      song.parts.flatMap(track => {
        const on = track.notes.filter(p => p.on);
        return on.length > LEAST ? on.filter(p => !keep.has(p)) : [];
      }),
    // A note that another planet of its galaxy already plays is missed the least.
    doubled = p =>
      song.parts.some(
        ({ notes }) =>
          notes.includes(p) &&
          isPitched(p) &&
          notes.some(q => q !== p && q.on && isPitched(q) && (q.n - p.n) % 12 === 0),
      );
  let resting = song.parts.flatMap(({ notes }) => notes.filter(p => !p.on)).length;
  const rest = p => {
    Object.assign(p, { on: false, rests: true });
    resting++;
  };
  for (let n = held; n > 0; n--) {
    const open = free(),
      spare = open.filter(doubled);
    if (open.length) rest(some(spare.length ? spare : open, 1)[0]);
  }
  // Then whoever fills the fullest bar most, until there is room.
  while (resting < MOST_RESTING) {
    const { perSecond, share } = fullest(song),
      open = free();
    if (perSecond <= room || !open.length) return;
    rest(open.reduce((a, b) => (share.get(b) > share.get(a) ? b : a)));
  }
}

// Makes room again after `kept` planets were given more to do. The top of the melody stays too.
export function makeRoom(song, mood, kept, chooser) {
  restPlanets(song, ROOM[mood], [...kept, topOf(song.parts[0])], chooser, 0);
}
// Tries stars until one fits. A song too full for any of them goes without.
export function balance(song, { mood, fast, chooser, shining = false }) {
  const room = ROOM[mood],
    { daring, parts } = song,
    { often, pick } = chooser;
  steadyKick(parts);
  shapeRiff(parts, daring, chooser, shining);
  // The riff can be counted on. Daring songs sometimes let a note of it go missing.
  for (const p of riffOf(parts)) p.chance = often(daring * 60) ? pick([85, 90, 95]) : 100;
  // Some songs have a loose melody instead, which never comes around quite the same.
  if (often(LOOSE)) for (const p of parts[0].notes) p.chance = Math.min(p.chance, pick(MAYBE));
  if (!shining) softenTop(parts, chooser);
  song.phrase = riffBars(parts);
  for (let left = TRIES; ; left--) {
    const draft = structuredClone(song),
      funky = left > 0 && !fast.includes(1) && canRun(draft.parts) && chooser.often(BASS_LINES),
      carriers = left ? addStar(draft, fast, funky, chooser) : [];
    if (funky) addBassLine(draft.parts, mood, chooser);
    // It sounds so seldom that it never needs to rest.
    if (!shining) {
      lowerCeiling(draft.parts);
      carriers.push(topOf(draft.parts[0]));
    }
    if (draft.swells)
      for (const p of draft.parts[1].notes.filter(isPad)) {
        // One long note says it better than a run of them.
        if (draft.parts[1].arp !== '0') p.arp = '0';
        carriers.push(p);
      }
    // Most songs hold a planet or two back, however quiet they are.
    restPlanets(draft, room, carriers, chooser, pick([0, 1, 1, 2, 2, 3]));
    if (!left || busiest(draft) <= room) return draft;
  }
}
