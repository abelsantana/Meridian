// Pad songs: long sounds that listen to each other. Two steady ones answer the melody where it
// leaves room, another joins them now and then on the same beat, and one may drift. They keep to
// the simplest notes of the chord. No DOM, audio or storage access.
import { isDrum, isPad } from './songs.js';

// The answers come around every two bars.
const LOOP = 8,
  STEP = 0.5;
// How long an answer needs, in beats.
const ROOM = 2;
// Sounds for the steady pair, clear enough to carry a phrase.
const flutes = Array(3).fill('Flute');
export const steadySounds = [...flutes, 'Bowed strings', 'Choir pad', 'Triangle pad'];

const beatsPerTurn = (p, track) => (p.period * track.den) / track.num;
// How much of the melody falls on each half beat of the loop.
function melodyOver(track) {
  const heard = Array(LOOP / STEP).fill(0);
  for (const p of track.notes) {
    if (!p.on || isDrum(p.voice)) continue;
    const cycle = beatsPerTurn(p, track),
      turns = Math.round((LOOP * 60) / cycle);
    for (let turn = 0; turn < turns; turn++) {
      const beat = (turn + 1 - p.phase) * cycle;
      heard[Math.round(beat / STEP) % heard.length] += p.chance / 100 / turns;
    }
  }
  return heard;
}
// The beat where the melody leaves the most room, late in the loop if there is a choice.
export function gapIn(track) {
  const heard = melodyOver(track),
    // The start of an answer matters most.
    weights = Array.from({ length: ROOM / STEP }, (_, i) => 1 / (1 + i / 2)),
    much = (at, i) => heard[(at / STEP + i) % heard.length],
    crowd = at => weights.reduce((sum, weight, i) => sum + weight * much(at, i), 0),
    // The first beat of a bar belongs to the bass.
    beats = [6, 5, 7, 2, 4, 3, 1];
  return beats.reduce((best, at) => (crowd(at) < crowd(best) - 0.02 ? at : best));
}

// Gives the harmony's planets their roles. `voices` are the steady sound and the pad, and `few`
// is for songs whose melody is made of long sounds already.
export function placePads(song, planets, { root, fifth, third, voices, few }, { often, pick }) {
  const [melody, harmony] = song.parts,
    [steady, pad] = voices,
    gap = gapIn(melody),
    // Two short sounds make one answer together. Ones that ring on take turns, an answer each.
    turns = isPad({ voice: steady }) ? 2 : 1,
    then = turns > 1 ? gap + LOOP : (gap + pick([1, 1, 1.5])) % LOOP,
    joins = pick([4, LOOP, LOOP]),
    drifts = often(50),
    [first, second] = pick([
      [root, fifth],
      [fifth, root],
    ]),
    place = (p, voice, n, cycle, at, chance, level) => {
      const speed = harmony.num / harmony.den,
        // Orbits are whole numbers of beats.
        period = Math.max(1, Math.round(cycle * speed));
      Object.assign(p, { voice, n, period, chance, level, on: true, rests: false });
      p.phase = 1 - ((at * speed) % period || 1e-9) / period;
      // One long note says it better than a run of them.
      p.arp = harmony.arp === '0' ? null : '0';
      p.octave = null;
      p.eachNote = false;
    },
    roles = [
      p => place(p, steady, first, LOOP * turns, gap, 100, pick([0.7, 0.8])),
      // It joins the first on its beat, usually on another note.
      p => {
        const chance = joins === LOOP ? pick([40, 50, 60]) : pick([25, 30, 35]);
        place(p, pad, often(80) ? second : first, joins, gap % joins, chance, 0.8);
      },
      p => place(p, steady, second, LOOP * turns, then, 100, pick([0.65, 0.75])),
      p => {
        const n = pick([third, root, fifth]);
        if (drifts) place(p, pad, n, pick([10, 12, 12]), pick([3, 5]), pick([40, 50, 60]), 0.6);
      },
    ];
  planets.slice(0, few ? 2 : roles.length).forEach((p, i) => roles[i](p));
}
