// A song's form: which planets play in each part, from the intro to the drop. It is worked out
// from the beat, so it keeps its place through pauses and edits. No DOM, audio or storage access.
import { seeded } from './core.js';
import { isDrum, lowVoices } from './songs.js';

const BAR = 4;
// Crossings can fall a hair before the beat they belong to.
const EARLY = 0.01;
// Fewer hits a beat than this is close to silence.
const THIN = 0.2;
// The most resting planets that are called in at once.
const GUESTS = 2;

// ---- Layers -----------------------------------------------------------------
// Every planet belongs to one layer. `guest` planets rest until the form calls them in.
const KICK = 7,
  BACKBEATS = [8, 23],
  EVERYTHING = ['lead', 'tune', 'chords', 'bass', 'kick', 'back', 'tick', 'fill'];
// The layers that carry a drop.
const CARRIERS = ['kick', 'back', 'bass', 'chords', 'lead'];
const without = (...layers) => EVERYTHING.filter(layer => !layers.includes(layer));
// How often a planet plays, in hits a beat.
const activity = p => ((p.chance / 100) * p.track.num) / p.track.den / p.period;
const busiestFirst = planets => [...planets].sort((a, b) => activity(b) - activity(a));
// `tracks` are galaxies with their planets. Returns a map from planet to layer.
export function castOf(tracks) {
  const cast = new Map(),
    playing = tracks.flatMap(track => track.planets).filter(p => p.on),
    give = (planets, layer) => planets.forEach(p => cast.set(p, layer)),
    drums = playing.filter(p => isDrum(p.voice)),
    kicks = drums.filter(p => p.voice === KICK),
    backs = drums.filter(p => BACKBEATS.includes(p.voice)),
    [tick, ...fills] = busiestFirst(drums.filter(p => !kicks.includes(p) && !backs.includes(p))),
    bass = playing.filter(p => lowVoices.includes(p.voice)),
    pitched = playing.filter(p => !isDrum(p.voice) && !bass.includes(p)),
    melody = busiestFirst(pitched.filter(p => p.track.index === 0));
  give(kicks, 'kick');
  give(backs, 'back');
  give(tick ? [tick] : [], 'tick');
  give(fills, 'fill');
  give(bass, 'bass');
  give(melody.slice(0, 3), 'lead');
  give(melody.slice(3), 'tune');
  give(
    pitched.filter(p => p.track.index !== 0),
    'chords',
  );
  const resting = tracks.flatMap(track => track.planets).filter(p => !p.on && p.rests);
  give(resting.slice(0, GUESTS), 'guest');
  return cast;
}

// ---- Parts ------------------------------------------------------------------
// One time through a song, as a list of { at, name, layers }, with `at` in beats. `lands` marks
// a drop, `strikes` names the layers that play together on the first beat, and an empty part is a
// held breath. Every time through is different.
function writeForm(seed, calm) {
  const random = seeded(1 + (seed % 2147483646));
  // The first numbers of nearby seeds are alike.
  for (let i = 0; i < 5; i++) random();
  const often = percent => random() * 100 < percent,
    pick = list => list[Math.floor(random() * list.length)],
    long = calm ? 12 : 16,
    short = calm ? 4 : 8,
    parts = [];
  let at = 0;
  const add = (name, bars, layers, more) => {
    parts.push({ at, name, layers, ...more });
    at += bars * BAR;
  };
  // Changes layers over equal steps, under one name.
  const steps = (name, bars, list) => list.forEach(layers => add(name, bars / list.length, layers));
  const breakdowns = [
    // Drums and bass step out, and leave the harmony.
    () => add('Breakdown', 8, ['lead', 'tune', 'chords']),
    // One layer at a time: the backbeat, the ticking, then the kick and bass.
    () =>
      steps('Breakdown', 8, [
        without('back', 'fill'),
        ['lead', 'tune', 'bass', 'kick'],
        ['lead', 'tune', 'chords', 'bass'],
        ['lead', 'tune'],
      ]),
    // The rhythm alone, then the melody alone.
    () =>
      steps('Breakdown', 8, [
        ['bass', 'kick', 'tick'],
        ['lead', 'chords'],
      ]),
  ];
  const drop = () => {
    steps('Build', short, [
      ['lead', 'tune', 'chords'],
      ['lead', 'tune', 'chords', 'tick'],
      ['lead', 'tune', 'chords', 'tick', 'fill'],
      ['lead', 'tune', 'chords', 'tick', 'fill', 'back'],
    ]);
    // A held breath: the last beats before the drop are silent.
    if (often(60)) {
      at -= pick([1, 2, 2]);
      add('Build', 0, []);
      at = Math.ceil(at / BAR) * BAR;
    }
    // Now and then the first drop is a false one.
    if (often(15)) add('Drop', 4, ['lead']);
    add('Drop', long, EVERYTHING, { lands: true, strikes: CARRIERS });
  };
  // The gentle way back, one layer at a time.
  const bloom = () => {
    steps('Bloom', short, [
      ['lead', 'tune', 'chords', 'bass'],
      ['lead', 'tune', 'chords', 'bass', 'tick'],
      without('back', 'fill'),
      without('fill'),
    ]);
    add('Main', long, EVERYTHING);
  };
  const returns = often(calm ? 50 : 80) ? drop : bloom;

  // The opening chord, so that a new song is heard at once.
  add('Intro', short / 2, ['lead', 'chords'], { strikes: ['chords', 'lead'] });
  add('Intro', short / 2, ['lead', 'tune', 'chords']);
  steps('Groove', short, [['lead', 'tune', 'chords', 'bass'], without('back', 'fill')]);
  add('Main', long, EVERYTHING);
  pick(breakdowns)();
  returns();
  // Resting planets take over from the end of the melody.
  add('Variation', 8, [...without('tune'), 'guest']);
  if (often(50)) {
    pick(breakdowns)();
    drop();
  }
  steps('Outro', short, [without('back', 'fill'), ['lead', 'tune', 'chords', 'bass']]);
  return { parts, length: at };
}

export const newSeed = (random = Math.random) => 1 + Math.floor(random() * 2e9);

// ---- Following it -------------------------------------------------------------
export class Form {
  // `beat` is the ensemble beat it starts from. Parts begin on its bars. `midway` starts with
  // everything playing, for a song that is already under way.
  constructor({ seed, bpm, beat, midway = false }) {
    Object.assign(this, { seed, calm: bpm < 80, from: 0, rounds: [] });
    const skip = midway ? this.round(0).parts.find(part => part.name === 'Main').at : 0;
    this.from = Math.floor(beat / BAR) * BAR - skip;
    this.rounds = [];
  }
  // Call when the planets, or what they play, have changed.
  follow(tracks) {
    this.cast = castOf(tracks);
    this.hits = {};
    for (const [p, layer] of this.cast) {
      const heard = !p.track.mute && p.track.level > 0 && p.level > 0;
      if (heard) this.hits[layer] = (this.hits[layer] ?? 0) + activity(p);
    }
  }
  round(i) {
    const before = i ? this.round(i - 1) : null;
    return (this.rounds[i] ??= {
      ...writeForm(this.seed + i * 7919, this.calm),
      start: before ? before.start + before.length : this.from,
    });
  }
  // The part at a beat, with where it starts and what comes next.
  at(beat) {
    let i = 0;
    while (this.round(i).start + this.round(i).length <= beat + EARLY) i++;
    const { parts, start } = this.round(i),
      k = Math.max(
        0,
        parts.findLastIndex(part => start + part.at <= beat + EARLY),
      ),
      following = parts.slice(k + 1).find(part => part.name !== parts[k].name || part.lands),
      again = this.round(i + 1);
    return {
      ...parts[k],
      start: start + parts[k].at,
      next: following
        ? { name: following.name, start: start + following.at }
        : { name: again.parts[0].name, start: again.start },
    };
  }
  // Whether a planet plays at a beat. A part that a song has too little for plays in full.
  includes(p, beat) {
    const layer = this.cast.get(p),
      { layers } = this.at(beat);
    if (!layer) return false;
    if (layers.includes(layer)) return true;
    if (!layers.length || layer === 'guest') return false;
    return layers.reduce((sum, name) => sum + (this.hits[name] ?? 0), 0) < THIN;
  }
  // The parts in a span of beats that open together or hold their breath, from just after `from`
  // up to `to`.
  moments(from, to) {
    const found = [];
    for (let i = 0; this.round(i).start <= to; i++)
      for (const { at, strikes, layers } of this.round(i).parts) {
        const beat = this.round(i).start + at;
        if ((strikes || !layers.length) && beat > from && beat <= to) found.push({ beat, strikes });
      }
    return found;
  }
  // One planet from each layer: the lowest bass, and the first of any other.
  strikers(layers) {
    return layers.flatMap(name => {
      const planets = [...this.cast].filter(([, layer]) => layer === name).map(([p]) => p);
      if (name === 'bass') planets.sort((a, b) => a.n - b.n);
      return planets.slice(0, 1);
    });
  }
}
