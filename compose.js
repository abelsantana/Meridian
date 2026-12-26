// Writes new songs. The rules pick a mood first, and everything else follows from it.
import { chancePatterns, scaleNotes, scales } from './core.js';
import { balance, makeRoom } from './balance.js';
import { Decks, slow } from './decks.js';
import { newSeed } from './form.js';
import { Namer } from './names.js';
import { writeChords } from './harmony.js';
import { placePads, steadySounds } from './pads.js';
import { arrange, instruments, isDrum, isPitched, lowVoices, note, titles } from './songs.js';

const id = name => instruments.indexOf(name);
// Each row lists the choices for one planet. Orbits are in beats, chances in percent.
const moods = {
  calm: {
    tempos: [62, 66, 70, 74, 78],
    melody: [
      [2, 3, 4],
      [3, 4, 5],
      [4, 5, 6],
      [6, 7, 8],
      [8, 10, 12],
      [12, 16],
    ],
    chords: [
      [4, 6],
      [6, 8],
      [8, 12],
      [8, 16],
    ],
    bass: [
      [12, 16],
      [16, 24],
    ],
    drums: {
      tick: [70, 80, 90],
      kick: [2],
      back: [
        [4, 1],
        [4, 3],
      ],
      fill: [35, 60, 70],
    },
    // The speeds that suit each galaxy when it leaves the song's own.
    speeds: [
      [
        [2, 1],
        [3, 2],
        [3, 4],
      ],
      [
        [2, 1],
        [1, 2],
      ],
      [
        [2, 1],
        [1, 2],
      ],
    ],
  },
  steady: {
    tempos: [84, 88, 92, 96, 100, 104],
    melody: [
      [2, 3],
      [3, 4],
      [4, 5],
      [4, 6],
      [6, 8],
      [8, 12],
    ],
    chords: [
      [4, 6],
      [4, 8],
      [6, 8],
      [8, 12],
    ],
    bass: [
      [4, 8],
      [8, 16],
    ],
    drums: {
      tick: [80, 90, 100],
      kick: [1, 2, 2],
      back: [
        [4, 1],
        [4, 3],
        [2, 1],
      ],
      fill: [45, 60, 75],
    },
    speeds: [
      [
        [2, 1],
        [1, 2],
        [3, 2],
      ],
      [
        [2, 1],
        [1, 2],
      ],
      [
        [2, 1],
        [1, 2],
      ],
    ],
  },
  bright: {
    tempos: [112, 116, 120, 124, 128, 132, 136],
    melody: [[2, 3], [2, 3, 4], [3, 4], [4, 5, 6], [6, 8], [8]],
    chords: [[4], [4, 8], [8], [8, 12]],
    bass: [
      [2, 4],
      [4, 8],
    ],
    drums: { tick: [80, 90, 100], kick: [1, 1, 2], back: [[2, 1]], fill: [50, 65, 80] },
    speeds: [
      [
        [1, 2],
        [3, 2],
        [3, 4],
      ],
      [[1, 2]],
      [[1, 2]],
    ],
  },
};
// Cymbals and shakers cut through at any volume, so they sit well under the kick and snare.
const loudness = {
  Kick: [0.95, 1],
  Snare: [0.7, 0.8, 0.9],
  Clap: [0.6, 0.7, 0.8],
  'Low tom': [0.6, 0.7, 0.8],
  Woodblock: [0.4, 0.5, 0.6],
  'Rim click': [0.45, 0.55, 0.65],
  'Hi-hat': [0.3, 0.4, 0.5],
  Shaker: [0.3, 0.4, 0.5],
  Ride: [0.2, 0.3, 0.4],
};
// The short sounds of the harmony, which leave space between its chords. Bells come up only now
// and then, since the melody has plenty of them.
const soft = ['Harp', 'Felt piano', 'Rhodes-style', 'Acoustic piano', 'Flute', 'Synth pluck'],
  softBells = ['Vibraphone', 'Handpan', 'Meridian', 'FM bell'];
// Nearly half of all songs have no pads behind them. Some have a light one or two, and a quarter
// are pad songs, where several play together. See pads.js.
const padPlans = [...Array(9).fill('none'), ...Array(6).fill('light'), ...Array(5).fill('many')];
// Who joins the sound that leads a melody. It is always from another group, and seldom a bell.
const partners = ['pianos', 'pianos', 'synths', 'synths', 'air', 'air', 'bells'];
// Where a melody sits. Most sit lower than its highest notes would like, and none so low that it
// gets in the way of the chords.
const registers = [60, 61, 62, 64, 65, 67],
  FLOOR = 53;
// The pitches of a melody and how much each is heard, for choosing chords to go under it.
export const tuneOf = planets =>
  planets.filter(p => p.on && isPitched(p)).map(p => [p.n, (p.chance * p.level) / p.period]);

// Ways to leave things to chance.
export function chooserFrom(random = Math.random) {
  const int = n => Math.floor(random() * n);
  return {
    int,
    pick: list => list[int(list.length)],
    often: percent => random() * 100 < percent,
    // Several different items, in random order.
    some(list, count) {
      const left = [...list];
      return Array.from({ length: count }, () => left.splice(int(left.length), 1)[0]);
    },
  };
}

// ---- Who does what ------------------------------------------------------------
// A song is written as a melody, a harmony and drums. This hands those jobs out, so that no
// galaxy and no planet always does the same one. Each planet keeps its job wherever it goes.
const KICK = id('Kick'),
  LOUDEST = 1.5;
// A planet that moves in with another galaxy sounds as it did in its own.
function moveIn(p, from, to) {
  const level = Math.round((100 * p.level * from.level) / to.level) / 100;
  if (level > LOUDEST) return null;
  const guest = { ...p, level };
  if (isDrum(p.voice)) return guest;
  if (p.arp === null && from.arp !== to.arp) guest.arp = from.arp;
  if (p.octave === null && (from.octave || to.octave))
    Object.assign(guest, { octave: from.octave, eachNote: from.eachNote });
  return guest;
}
function trade(parts, { pick, some }) {
  const [a, b] = some(parts, 2),
    // The kick and the basses hold a song together, and stay with their own.
    free = ({ notes }) =>
      notes.filter(p => p.on && p.voice !== KICK && !lowVoices.includes(p.voice)),
    [p, q] = [pick(free(a)), pick(free(b))];
  // At another speed it would play something else.
  if (!p || !q || a.num * b.den !== b.num * a.den) return false;
  const [there, here] = [moveIn(p, a, b), moveIn(q, b, a)];
  if (!there || !here) return false;
  a.notes[a.notes.indexOf(p)] = here;
  b.notes[b.notes.indexOf(q)] = there;
  return true;
}
export function deal(song, chooser) {
  const { often, some } = chooser,
    { parts } = song;
  parts.forEach(({ notes }, i) => {
    for (const p of notes) p.part = i ? 'harmony' : 'melody';
  });
  // The drums in any order.
  parts[2].notes = some(parts[2].notes, 6);
  // Often a planet or two change places with ones from another galaxy. Not every pair can.
  for (let left = chooser.pick([0, 1, 1, 2]), tries = 8; left && tries; tries--)
    if (trade(parts, chooser)) left--;
  song.parts = some(parts, 3);
  return song;
}

// `taken` are names that other songs already have, and `namer` remembers the ones it gave lately.
// `decks` remember which sounds the last songs had.
export function composeSong(
  random = Math.random,
  { taken = [], namer = new Namer(), decks = new Decks() } = {},
) {
  const chooser = chooserFrom(random),
    { int, pick, often, some } = chooser,
    choose = (...list) => pick(list),
    orbits = rows => rows.map(pick).sort((a, b) => a - b);
  const mood = choose('calm', 'steady', 'bright'),
    { tempos, melody, chords, bass, drums, speeds } = moods[mood],
    title = namer.name(chooser, { taken: [...titles, ...taken], quick: mood === 'bright' });
  const home = { root: int(12), scale: pick(Object.keys(scales).filter(s => s !== 'Chromatic')) },
    root = 36 + home.root,
    steps = scales[home.scale],
    third = steps.find(step => step >= 3),
    fifth = 7;
  // Each kind of movement comes up on its own, and lands on any galaxy that can use it.
  const luck = often(50) ? choose([0], [1], [0, 1]) : [];

  // A few songs keep a bright, steady top. In the others it is a sparkle.
  const shining = often(12),
    lead = decks.draw('lead', chooser),
    // One melody in twenty is nothing but bells, on purpose.
    partner = lead === 'bells' && often(15) ? lead : pick(partners.filter(g => g !== lead)),
    voiceOf = (group, ...not) =>
      decks.draw(group, chooser, v => !not.includes(v) && !(mood === 'bright' && slow.includes(v))),
    leader = voiceOf(lead),
    second = voiceOf(partner, leader),
    // The leader has four of the six planets.
    duet = some([leader, leader, leader, leader, second, second], 6).map(id),
    // Many songs stay on one chord, which has a pull of its own.
    still = often(30),
    // A melody of long sounds needs no pads behind it.
    long = [leader, second].some(v => slow.includes(v)),
    padPlan = pick(padPlans),
    padSong = padPlan === 'many',
    padless = padPlan === 'none' || (!padSong && long),
    padCount = padPlan === 'light' ? choose(1, 1, 1, 2) : 0,
    pad = padless ? null : id(decks.draw('pad', chooser, v => v !== leader && v !== second)),
    colors = (often(15) ? softBells : soft).filter(v => ![leader, second].includes(v)),
    [color, color2] = some(colors, 2).map(id),
    padSlots = some([...chords.keys()], Math.min(padCount, chords.length)),
    // With no chord changes to wait for, they come in by themselves a little more often.
    padChances = still ? [25, 30, 35] : [15, 20, 25, 30],
    low = id(decks.draw('bass', chooser)),
    // Six random notes from two octaves of the scale. Mostly high to low, so that quick orbits
    // sing over slow ones, and sometimes in any order.
    // It starts no lower than the chords do.
    register = Math.max(root + 18, shining ? 67 : pick(registers)),
    climb = () => scaleNotes(home, register, random),
    ladder = Array.from({ length: 20 }, climb).find(notes => notes.at(-1) >= FLOOR) ?? climb(),
    tune = choose(ladder, ladder, some(ladder, 6)),
    // At speed a melody soon repeats itself, so quicker songs leave most of its notes to chance:
    // usually Sparse, sometimes Loose. The fastest planet repeats most, and plays least.
    [loose, sparse] = chancePatterns[0],
    airy = mood === 'calm' ? null : often(75) ? sparse : loose,
    dice = (galaxy, ...chances) => (luck.includes(galaxy) ? pick(chances) : 100);
  const parts = [
    orbits(melody).map((period, j) =>
      note(
        tune[j],
        duet[j],
        period,
        int(period * 2) / 2,
        // One planet in a calm song can always be counted on.
        airy
          ? j
            ? airy[j]
            : choose(20, 25, 30, 35)
          : j === 2
            ? 100
            : dice(0, 50, 60, 70, 80, 90, 100),
        airy && !j ? choose(0.5, 0.6, 0.7) : choose(0.7, 0.8, 0.9, 1),
      ),
    ),
    [
      ...orbits(chords).map((period, j) => {
        const swells = pad !== null && padSlots.includes(j);
        return note(
          root + 12 + choose(0, third, fifth),
          swells ? pad : choose(color, color, color2),
          period,
          // Pads that swell come in with the chords. Now and then one crosses between them.
          swells ? choose(1, 1.5, 2.5, 3) : int(period),
          swells ? pick(padChances) : dice(1, 60, 70, 80, 90, 100),
          choose(0.7, 0.85, 1),
        );
      }),
      // The lowest note lands on the first beat.
      ...orbits(bass).map((period, j) =>
        note(root + (j ? 0 : choose(0, fifth, 12)), low, period, j ? 0 : int(period)),
      ),
    ],
    [
      [
        62,
        choose('Hi-hat', 'Shaker'),
        1,
        mood === 'bright' ? 0.5 : choose(0.25, 0.5, 0.75),
        drums.tick,
      ],
      [49, 'Kick', pick(drums.kick), 0, [100]],
      [58, choose('Snare', 'Clap'), ...pick(drums.back), [90, 100]],
      [
        53,
        choose('Snare', 'Hi-hat', 'Woodblock', 'Rim click'),
        choose(4, 8),
        choose(1.5, 2.5, 3, 3.5),
        drums.fill,
      ],
      [47, choose('Kick', 'Low tom', 'Woodblock'), 8, choose(2, 4.5, 6), [50]],
      [42, choose('Low tom', 'Ride'), choose(8, 16), choose(3.5, 5.5, 7.5), [30]],
    ].map(([n, sound, period, start, chances]) =>
      note(n, id(sound), period, start, pick(chances), pick(loudness[sound])),
    ),
  ];
  const song = arrange(title, home, pick(tempos), parts);

  const fast = [];
  if (often(50))
    for (const i of some([0, 1, 2], choose(1, 1, 2))) {
      const [num, den] = pick(speeds[i]);
      Object.assign(song.parts[i], { num, den });
      if (num > den) fast.push(i);
    }
  // How far it strays from the rules. Most songs stray a little, and a few a lot.
  const daring = Math.round(random() ** 1.4 * 100) / 100;
  Object.assign(song, {
    arranged: true,
    seed: newSeed(random),
    daring,
    answers: often(40),
    shifts: true,
    swells: !padSong,
  });
  const done = balance(song, { mood, fast, chooser, shining });
  if (padSong) {
    const steady = pick(steadySounds.map(id).filter(v => v !== pad && !duet.includes(v))),
      [low3, low5] = [third, fifth].map(step => root + 12 + step),
      players = done.parts[1].notes.slice(0, chords.length);
    placePads(
      done,
      players,
      { root: root + 12, third: low3, fifth: low5, voices: [steady, pad], few: long },
      chooser,
    );
    makeRoom(done, mood, players.slice(0, 3), chooser);
  }
  done.chords = still
    ? null
    : writeChords(home, song.bpm, daring, chooser, tuneOf(done.parts[0].notes));
  return deal(done, chooser);
}
