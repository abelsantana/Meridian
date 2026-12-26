// A song's form: which planets play in each part, from the intro to the drop. It is worked out
// from the beat, so it keeps its place through pauses and edits. No DOM, audio or storage access.
import { seeded, wrap } from './core.js';
import { CEILING } from './movement.js';
import { isDrum, isPad, jobOf, lowVoices } from './songs.js';

const BAR = 4;
// Crossings can fall a hair before the beat they belong to.
const EARLY = 0.01;
// Fewer hits a beat than this is close to silence.
const THIN = 0.2;
// The most resting planets that are called in at once.
const GUESTS = 2;

// Random numbers for a seed. The first few of nearby seeds are alike, so they are skipped.
function warm(seed) {
  const random = seeded(1 + (seed % 2147483646));
  for (let i = 0; i < 5; i++) random();
  return random;
}

// ---- Layers -----------------------------------------------------------------
// Every planet belongs to one layer. `guest` planets rest until the form calls them in.
const KICK = 7,
  BACKBEATS = [8, 23],
  EVERYTHING = ['lead', 'tune', 'chords', 'bass', 'kick', 'back', 'tick', 'fill'];
// The layers that carry a drop.
const CARRIERS = ['kick', 'bass', 'chords'];
// The layers that open a song together.
const OPENERS = ['kick', 'bass', 'chords', 'lead'];
const without = (...layers) => EVERYTHING.filter(layer => !layers.includes(layer));
// How often a planet plays, in hits a beat.
const activity = p => ((p.chance / 100) * p.track.num) / p.track.den / p.period;
// Likely enough to play that a listener will know the tune when it comes around.
const isSteady = p => p.chance >= 80;
const busiestFirst = planets => [...planets].sort((a, b) => activity(b) - activity(a));
// `tracks` are galaxies with their planets. Returns a map from planet to layer. `seed` picks which
// of the resting planets are called in, so that every galaxy gets a turn.
export function castOf(tracks, seed = 1) {
  const cast = new Map(),
    playing = tracks.flatMap(track => track.planets).filter(p => p.on),
    give = (planets, layer) => planets.forEach(p => cast.set(p, layer)),
    drums = playing.filter(p => isDrum(p.voice)),
    kicks = drums.filter(p => p.voice === KICK),
    backs = drums.filter(p => BACKBEATS.includes(p.voice)),
    [tick, ...fills] = busiestFirst(drums.filter(p => !kicks.includes(p) && !backs.includes(p))),
    bass = playing.filter(p => lowVoices.includes(p.voice)),
    pitched = playing.filter(p => !isDrum(p.voice) && !bass.includes(p)),
    // The riff: planets that can be counted on, then whoever plays most.
    melody = busiestFirst(pitched.filter(p => jobOf(p) === 'melody')).sort(
      (a, b) => isSteady(b) - isSteady(a),
    );
  give(kicks, 'kick');
  give(backs, 'back');
  give(tick ? [tick] : [], 'tick');
  give(fills, 'fill');
  give(bass, 'bass');
  give(melody.slice(0, 3), 'lead');
  give(melody.slice(3), 'tune');
  give(
    pitched.filter(p => jobOf(p) !== 'melody'),
    'chords',
  );
  const resting = tracks.flatMap(track => track.planets).filter(p => !p.on && p.rests),
    random = warm(seed);
  for (let i = 0; i < GUESTS && resting.length; i++)
    give(resting.splice(Math.floor(random() * resting.length), 1), 'guest');
  return cast;
}

// ---- Landing ----------------------------------------------------------------
// How many beats early or late a drop may come, to land where the song would come in by itself.
const SOONER = 4,
  LATER = 12;
// The beats when a planet crosses the meridian: every `cycle`, and one of them at `first`.
const crossingsOf = (p, clock) => {
  const cycle = (p.period * p.track.den) / p.track.num;
  return { cycle, first: clock.total + (Math.ceil(p.pos) - p.pos) * cycle };
};
const crossesAt = ({ cycle, first }, beat) =>
  Math.abs(beat - first - Math.round((beat - first) / cycle) * cycle) < EARLY;

// ---- Parts ------------------------------------------------------------------
// Main is the heart of a song: the riff, over steady bass and drums. It leaves out the fills and
// the resting planets, so that a drop still has something to add.
const MAIN = without('fill'),
  FULL = [...EVERYTHING, 'guest'],
  GROOVE = ['lead', 'chords', 'bass', 'kick'],
  // The riff rests, and the harmony takes the tune.
  HANDOFF = ['chords', 'bass', 'kick', 'back', 'tick', 'guest'];
// How many drops in a hundred lead to one.
const HANDOFFS = 40;
// How many Mains in a hundred do without their pads.
const SITS_OUT = 35;
// Main stays this many seconds, and up to this many when it opens a song or follows a drop.
const STAY = [35, 50],
  STAY_LONG = [45, 60];
// A new song reaches Main within this many seconds, so that a listener soon knows what it is.
const OPENING = 5;

// One time through a song, as a list of { at, name, layers }, with `at` in beats. `lands` marks
// a drop, `strikes` names the layers that play together on the first beat, and an empty part is a
// held breath. Every time through is different. Changes always have a Main between them. `land`
// moves a drop from the beat it was planned for to one where the song would come in by itself, and
// `whole` moves a beat on to where the riff begins. `decide` makes a choice that depends on the
// planets, and is told when the outcome begins, since from then on it stands.
function writeForm(seed, bpm, opening, { land, whole, shifts, canHandOff, decide }) {
  const random = warm(seed),
    often = percent => random() * 100 < percent,
    pick = list => list[Math.floor(random() * list.length)],
    calm = bpm < 80,
    second = bpm / 60 / BAR,
    // A number of bars that lasts about so many seconds, in fours, so that phrases stay whole.
    lasting = ([least, most], fewest, longest) => {
      const bars = Math.round(((least + random() * (most - least)) * second) / 4) * 4;
      return Math.min(longest, Math.max(fewest, bars));
    },
    parts = [];
  let at = 0;
  const add = (name, bars, layers, more) => {
    parts.push({ at, name, layers, ...more });
    at += bars * BAR;
  };
  // Changes layers over equal steps, under one name.
  const steps = (name, bars, list) => list.forEach(layers => add(name, bars / list.length, layers));
  // The end of a Main waits for the riff to come around, so that no change cuts it short.
  const main = seconds => {
    const end = at + lasting(seconds, 12, 32) * BAR;
    add('Main', (whole(end) - at) / BAR, MAIN);
  };

  // The kick stays through most of these, and the chords step out of most.
  const breakdowns = [
    // Down to the riff and the pulse.
    bars => add('Breakdown', bars, ['lead', 'kick']),
    // The bass line on its own over the drums, then with the riff.
    bars =>
      steps('Breakdown', bars, [
        ['bass', 'kick', 'tick'],
        ['bass', 'kick', 'tick', 'lead'],
      ]),
    // The rhythm alone, then the riff over the kick.
    bars =>
      steps('Breakdown', bars, [
        ['bass', 'kick', 'back', 'tick'],
        ['lead', 'chords', 'kick'],
      ]),
    // The melody lets go of the drums, and the kick finds it again.
    bars =>
      steps('Breakdown', bars, [
        ['lead', 'tune', 'chords'],
        ['lead', 'tune', 'chords', 'kick'],
      ]),
  ];
  const changes = {
    breakdown() {
      pick(breakdowns)(lasting([9, 16], 4, 8));
      // Usually a couple of bars to settle back in.
      if (often(75)) add('Groove', 2, GROOVE);
      main(STAY);
    },
    // Resting planets take over from the end of the melody.
    variation() {
      add('Variation', lasting([12, 18], 4, 8), [...without('tune', 'fill'), 'guest']);
      main(STAY);
    },
    drop() {
      // Either the bass or the chords go first, and the kick last, just before the drop. That gap
      // is what makes it hit.
      const bars = lasting([10, 15], 4, 8),
        gap = calm ? 1 : 2,
        under = often(50) ? ['lead', 'tune', 'bass'] : ['lead', 'tune', 'chords'],
        // A held breath: the last beats before the drop are silent.
        held = often(60) ? pick([1, 2, 2]) : 0,
        // Now and then the first drop is a false one.
        fake = often(15) ? 2 : 0,
        // Some drops belong to the bass, and the chords wait for the second half.
        bassy = often(40),
        list = bassy ? FULL.filter(layer => layer !== 'chords') : FULL,
        planned = at + (bars + fake) * BAR,
        early = fake * BAR,
        // Where the drop is headed, until it or the false one before it is there.
        landing = decide(
          () => land(planned, early),
          beat => beat - early,
        );
      add('Build', bars / 2, [...under, 'kick', 'tick']);
      // The build waits for the landing, or hurries to it. What follows the drop stays in place.
      const last = landing - (gap + fake) * BAR;
      if (bars / 2 > gap && at < last) add('Build', 0, [...under, 'kick', 'tick', 'back']);
      at = last;
      add('Build', gap, [...under, 'tick', 'back', 'fill']);
      if (held) {
        at -= held;
        add('Build', 0, []);
        at += held;
      }
      if (fake) {
        add('Drop', fake, ['lead']);
        // The real one can still move with the kick.
        at = decide(
          () => land(planned, 0),
          beat => beat,
        );
      }
      const strikes = CARRIERS.filter(layer => list.includes(layer));
      add('Drop', bassy ? 4 : 8, list, { lands: true, strikes });
      if (bassy) add('Drop', 4, FULL);
      at = planned + 8 * BAR;
      if (shifts && often(HANDOFFS)) {
        const bars = lasting([12, 18], 4, 8);
        if (decide(canHandOff, () => at)) add('Handoff', bars, HANDOFF);
      }
      main(STAY_LONG);
    },
  };
  // Which changes, in order. The same one never comes twice in a row.
  const count = pick(calm ? [2, 3, 3] : [3, 3, 4]),
    dropAt = often(calm ? 75 : 90) ? pick(count > 2 ? [1, 1, 2] : [1]) : -1,
    plan = [];
  for (let i = 0; i < count; i++) {
    const last = plan.at(-1),
      others = Object.keys(changes).filter(
        // One before a planned drop leaves room for it, and drops are rare on their own.
        name => name !== last && (name !== 'drop' || (i > dropAt + 1 && dropAt >= 0 && often(40))),
      );
    plan.push(i === dropAt ? 'drop' : pick(others));
  }

  if (opening)
    // No slow start: the bass, kick and riff come in together, then everything else.
    add('Groove', Math.max(1, Math.min(2, Math.floor(OPENING * second))), GROOVE, {
      strikes: OPENERS,
    });
  else {
    add('Intro', 2, ['lead', 'chords'], { strikes: ['chords', 'lead'] });
    add('Groove', 2, GROOVE);
  }
  main(STAY_LONG);
  for (const name of plan) changes[name]();
  // Without a drop, the last Main is where everything comes in.
  if (dropAt < 0) parts.at(-1).layers = EVERYTHING;
  add('Outro', 2, GROOVE);
  // Where each part, with all its steps, began, and how many Mains came before.
  let mains = -1;
  parts.forEach((part, i) => {
    const before = parts[i - 1],
      goesOn = before?.name === part.name && !part.lands;
    if (part.name === 'Main' && !goesOn) mains++;
    part.first = goesOn ? before.first : part.at;
    part.main = Math.max(0, mains);
  });
  return { parts, length: at };
}

// ---- Shifts -------------------------------------------------------------------
const SWAPPED = without('tick'),
  // Beats of a bar: for the harmony's tune, and for a bass that pushes.
  TUNES = [
    [0, 1.5, 2.5],
    [0, 1, 2.5],
    [0.5, 1.5, 3],
    [0, 0.5, 2],
    [0, 2],
  ],
  PUSHES = [[2.5], [1.5], [1.5, 3.5], [3.5]];
// Whether a planet's crossings unfold into a line of their own.
const runs = p => (p.arp ?? p.track.arp ?? '0') !== '0';

export const newSeed = (random = Math.random) => 1 + Math.floor(random() * 2e9);

// ---- Following it -------------------------------------------------------------
export class Form {
  // `beat` is the ensemble beat it starts from. Parts begin on its bars. `midway` starts with
  // everything playing, for a song that is already under way.
  constructor({
    seed,
    bpm,
    beat,
    daring = 0,
    phrase = 2,
    answers = false,
    shifts = false,
    swells = false,
    midway = false,
  }) {
    Object.assign(this, { seed, bpm, daring, phrase, answers, shifts, swells });
    Object.assign(this, { from: 0, rounds: [] });
    const skip = midway ? this.round(0).parts.find(part => part.name === 'Main').at : 0;
    this.from = Math.floor(beat / BAR) * BAR - skip;
    this.rounds = [];
  }
  // Call when the planets, or what they play, have changed.
  // The clock says when they are due, which is where drops land. What has begun stays as it was,
  // so that an edit never moves the song to another part.
  follow(tracks, clock) {
    this.cast = castOf(tracks, this.seed);
    this.due = new Map([...this.cast.keys()].map(p => [p, crossingsOf(p, clock)]));
    this.hits = {};
    for (const [p, layer] of this.cast) {
      const heard = !p.track.mute && p.track.level > 0 && p.level > 0;
      if (heard) this.hits[layer] = (this.hits[layer] ?? 0) + activity(p);
    }
    // Nobody can answer if the rest of the melody is off.
    this.answering = this.answers && this.hits.tune > 0;
    const now = clock.total + EARLY,
      begun = this.rounds.filter(round => round.start <= now),
      current = begun.pop();
    this.rounds = begun;
    if (current)
      this.rounds.push(
        this.write(begun.length, current.start, current.decisions, now - current.start),
      );
  }
  round(i) {
    if (this.rounds[i]) return this.rounds[i];
    const before = i ? this.round(i - 1) : null;
    return (this.rounds[i] = this.write(i, before ? before.start + before.length : this.from));
  }
  // Writes a time through that starts at a beat, or writes it again when it has come as far as
  // `now`. Of its `earlier` decisions, those that have begun stand, and none can begin in the past.
  write(i, start, earlier = [], now = 0) {
    const riff = this.phrase * BAR,
      decisions = [],
      written = writeForm(this.seed + i * 7919, this.bpm, !i, {
        land: (at, early) => this.landing(start + at, start + now + early) - start,
        whole: at => Math.ceil((start + at) / riff) * riff - start,
        shifts: this.shifts,
        canHandOff: () => this.hits?.chords > 0,
        decide: (choose, beginsAt) => {
          const before = earlier[decisions.length],
            fresh = before?.at <= now ? before : { result: choose() };
          fresh.at = beginsAt(fresh.result);
          const decision = before && fresh.at <= now ? before : fresh;
          decisions.push(decision);
          return decision.result;
        },
      });
    return { ...written, start, decisions };
  }
  // The beat near a planned drop that suits it best: where the kick is due together with the
  // lowest bass, on a bar if the kick has one, and if possible where the riff begins. Without a kick, the basses decide.
  // It comes after the beat `past`.
  landing(planned, past) {
    if (!this.due) return planned;
    const heard = name =>
        this.planetsOf(name).filter(p => !p.track.mute && p.track.level > 0 && p.level > 0),
      // The steady kick, rather than an extra one that comes around now and then.
      kicks = busiestFirst(heard('kick')).slice(0, 1),
      basses = heard('bass').sort((a, b) => a.n - b.n),
      due = (p, beat) => crossesAt(this.due.get(p), beat),
      worth = beat =>
        (basses.length && due(basses[0], beat) ? 9 : basses.some(p => due(p, beat)) ? 5 : 0) +
        (wrap(beat + EARLY, this.phrase * BAR) < 2 * EARLY ? 2.5 : 0) +
        (wrap(beat + EARLY, BAR) < 2 * EARLY ? 12 : 0) -
        Math.abs(beat - planned) / BAR;
    let best = null;
    for (const p of kicks.length ? kicks : basses) {
      const { cycle, first } = this.due.get(p);
      let beat = first + Math.ceil((planned - SOONER - EARLY - first) / cycle) * cycle;
      for (; beat <= planned + LATER + EARLY; beat += cycle) {
        if (beat <= past) continue;
        // Whole beats are kept whole.
        const near = Math.abs(beat - Math.round(beat)) < EARLY ? Math.round(beat) : beat;
        if (best === null || worth(near) > worth(best)) best = near;
      }
    }
    return best ?? planned;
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
      round: i,
      start: start + parts[k].at,
      since: start + parts[k].first,
      next: following
        ? { name: following.name, start: start + following.at }
        : { name: again.parts[0].name, start: again.start },
    };
  }
  // Whether a planet plays at a beat. A part that a song has too little for plays in full.
  includes(p, beat) {
    const layer = this.cast.get(p),
      { name, round, since, layers: planned } = this.at(beat),
      layers = this.swapsTick(name, round) ? SWAPPED : planned;
    if (!layer || this.sitsOut(p, name, since)) return false;
    if (this.answering && (layer === 'lead' || layer === 'tune')) {
      const turn = this.turnAt(beat);
      // The riff leaves a gap, and the rest of the melody speaks only then. See `answer`.
      if (turn) return layer === 'lead' && !turn.answer;
    }
    if (layers.includes(layer)) return this.twistOf(p, beat)?.silent !== true;
    if (!layers.length || layer === 'guest') return false;
    return layers.reduce((sum, name) => sum + (this.hits[name] ?? 0), 0) < THIN;
  }
  // Whether a planet is one of the pads that keep to the moments that need them.
  isSwell(p) {
    return this.swells && isPad(p) && jobOf(p) === 'harmony';
  }
  // Pads that swell stay out of the small parts and of some Mains, so that they are missed.
  sitsOut(p, name, since) {
    if (!this.isSwell(p)) return false;
    if (name === 'Main') return warm(this.seed + since * 17)() * 100 < SITS_OUT;
    return ['Intro', 'Groove', 'Outro'].includes(name);
  }
  // ---- Listening to each other ---
  // Where the riff first begins in a part, which can be a bar or two in.
  riffFrom(beat) {
    const riff = this.phrase * BAR;
    return Math.ceil((beat - EARLY) / riff) * riff;
  }
  // Whose turn it is in a Main where the melody answers the riff. The answer is the last quarter.
  turnAt(beat) {
    const { name, since } = this.at(beat),
      begun = this.riffFrom(since);
    if (name !== 'Main') return null;
    const length = Math.max(4, 2 * this.phrase) * BAR,
      into = (beat + EARLY - begun) % length;
    return { answer: into >= length * 0.75 };
  }
  // The answers that begin in a span of beats: a few notes, passed between the planets of the
  // rest of the melody.
  answersIn(from, to) {
    if (!this.answering) return [];
    const found = [],
      planets = this.planetsOf('tune');
    // Answers can have started a little before the span.
    for (let bar = Math.ceil(from / BAR) * BAR - BAR; bar <= to; bar += BAR) {
      if (!this.turnAt(bar)?.answer || this.turnAt(bar - BAR)?.answer) continue;
      const random = warm(this.seed + bar * 31),
        gap = [0.5, 0.5, 1, 0.75][Math.floor(random() * 4)],
        count = 2 + Math.floor(random() * 3),
        first = Math.floor(random() * planets.length);
      for (let k = 0; k < count; k++) {
        const beat = bar + k * gap;
        if (beat > from && beat <= to)
          found.push({ beat, p: planets[(first + k) % planets.length] });
      }
    }
    return found;
  }
  // The riff plays three times the same. On the fourth its second half can change. Returns how,
  // or null. `move` is as in harmony.js.
  twistOf(p, beat) {
    if (!this.isLead(p)) return null;
    const { name, since } = this.at(beat);
    if (name !== 'Main') return null;
    const bars = (beat + EARLY - this.riffFrom(since)) / BAR,
      time = Math.floor(bars / this.phrase);
    if (time % 4 !== 3 || bars % this.phrase < this.phrase / 2) return null;
    const random = warm(this.seed + since * 13 + time * 101);
    // Sometimes the surprise is that nothing changes.
    if (random() < 0.25) return null;
    // Out of the key, for songs that dare.
    if (random() < this.daring * 0.4) return { move: { jump: random() < 0.5 ? 1 : -1 } };
    const steps = [1, 2, -1, -2],
      low = this.shifts && p.n + 12 > CEILING;
    return [
      { octave: low ? -12 : 12 },
      { silent: true },
      { move: { step: steps[Math.floor(random() * 4)] } },
      { move: { step: steps[Math.floor(random() * 4)] } },
    ][Math.floor(random() * 4)];
  }
  // ---- Each time through ---
  // What is different this time: 'melody', 'groove' or 'drums', in turn. Every fourth time the
  // song comes home. Daring songs change two things at once.
  shiftsIn(round) {
    if (!this.shifts || round % 4 === 0) return [];
    const kinds = ['melody', 'groove', 'drums'],
      first = this.seed + Math.floor(round / 4) + (round % 4);
    return kinds.filter(
      (kind, i) => first % 3 === i || (this.daring > 0.7 && (first + 1) % 3 === i),
    );
  }
  chance(round) {
    return warm(this.seed + round * 6151);
  }
  // Either the ticking gives way to the fills, or the backbeat rolls into every fourth bar.
  swapsTick(name, round) {
    return (
      name === 'Main' &&
      this.shiftsIn(round).includes('drums') &&
      this.hits.fill > 0 &&
      (!this.hits.back || this.chance(round)() < 0.5)
    );
  }
  lowest() {
    return this.planetsOf('bass').sort((a, b) => a.n - b.n)[0];
  }
  // Where a planet's note goes for a whole part, or null. Applied before any twist.
  bendOf(p, beat) {
    const layer = this.cast.get(p);
    if (!this.shifts || !['lead', 'chords', 'bass'].includes(layer)) return null;
    const { name, round } = this.at(beat);
    if (layer === 'chords') return name === 'Handoff' ? { octave: 12 } : null;
    const kinds = this.shiftsIn(round);
    if (layer === 'lead' && kinds.includes('melody')) {
      const random = this.chance(round),
        leads = this.planetsOf('lead');
      if (random() < 0.3 && leads.every(q => q.n + 12 <= CEILING)) return { octave: 12 };
      const who = Math.floor(random() * leads.length),
        step = [1, 2, -1, -2][Math.floor(random() * 4)];
      return leads[who] === p ? { move: { step } } : null;
    }
    // A bass line answers itself an octave up, every other bar.
    if (layer === 'bass' && kinds.includes('groove') && runs(p) && p === this.lowest())
      return Math.floor((beat + EARLY) / BAR) % 2 ? { octave: 12 } : null;
    return null;
  }
  // The notes that planets play besides their own crossings, in a span of beats: the harmony's
  // tune in a handoff, a bass that pushes, and rolls on the backbeat.
  extrasIn(from, to) {
    if (!this.shifts) return [];
    const found = [],
      play = (p, beat) => {
        if (p && beat > from && beat <= to && !crossesAt(this.due.get(p), beat))
          found.push({ beat, p });
      };
    for (let bar = Math.ceil(from / BAR) * BAR - BAR; bar <= to; bar += BAR) {
      const { name, round, since } = this.at(bar),
        kinds = this.shiftsIn(round),
        into = Math.round((bar - since) / BAR);
      if (into < 0) continue;
      if (name === 'Handoff') {
        // Two bars that come around, so that it is a tune and not a ramble.
        const random = warm(this.seed + since * 7 + (into % 2) * 31),
          planets = this.planetsOf('chords');
        for (const at of TUNES[Math.floor(random() * TUNES.length)])
          play(planets[Math.floor(random() * planets.length)], bar + at);
      }
      if (name !== 'Main') continue;
      const bass = this.lowest();
      if (kinds.includes('groove') && bass && !runs(bass))
        for (const at of PUSHES[Math.floor(this.chance(round)() * PUSHES.length)])
          play(bass, bar + at);
      if (kinds.includes('drums') && into % 4 === 3 && !this.swapsTick(name, round))
        for (const at of [3.5, 3.75]) play(this.planetsOf('back')[0], bar + at);
    }
    return found;
  }
  isLead(p) {
    return this.cast.get(p) === 'lead';
  }
  planetsOf(name) {
    return [...this.cast].filter(([, layer]) => layer === name).map(([p]) => p);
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
  // One planet from each layer: the lowest bass, and the first of any other. A layer that is due
  // at that beat by itself needs no help, and a planet that never plays gives none.
  strikers(layers, beat) {
    return layers.flatMap(name => {
      const { name: part, since } = this.at(beat),
        planets = this.planetsOf(name).filter(p => p.chance > 0 && !this.sitsOut(p, part, since));
      if (planets.some(p => p.chance === 100 && crossesAt(this.due.get(p), beat))) return [];
      if (name === 'bass') planets.sort((a, b) => a.n - b.n);
      return planets.slice(0, 1);
    });
  }
}
