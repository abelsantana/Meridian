// Built-in songs, the song format and the saved library.
import { scales, LOW, HIGH } from './core.js';
import { isArp, octaves } from './movement.js';
import { presets } from './presets.js';
export const VERSION = 4,
  LEVELS = [0.36, 0.72, 0.95];
// Append only: saved arrangements refer to instruments by numeric ID.
export const instruments = [
  'Meridian',
  'Marimba',
  'Warm organ',
  'Flute',
  'Glass bells',
  'Deep bass',
  'Vibraphone',
  'Kick',
  'Snare',
  'Hi-hat',
  'Low tom',
  'Rhodes-style',
  'Felt piano',
  'Kalimba',
  'Handpan',
  'Harp',
  'Bowed strings',
  'Dusk pad',
  'Pluck bass',
  'Pulse bass',
  'Woodblock',
  'Rim click',
  'Shaker',
  'Clap',
  'Ride',
  'Acoustic piano',
  'Xylophone',
  'Saw pad',
  'Square pad',
  'Triangle pad',
  'Sweep pad',
  'Choir pad',
  'Synth pluck',
  'Soft lead',
  'FM bell',
  'Acid bass',
  'Wobble bass',
  'Synth brass',
  'Solar wind',
  'Moon chime',
  'Comet pluck',
  'Android choir',
  'Arcade lead',
  'Star static',
  'Fuzz bass',
  'Pulsar',
];
export const drumLabels = {
  7: 'Kick',
  8: 'Snare',
  9: 'Hat',
  10: 'Tom',
  20: 'Wood',
  21: 'Rim',
  22: 'Shake',
  23: 'Clap',
  24: 'Ride',
};
export const isDrum = id => Object.hasOwn(drumLabels, id);
export const isPitched = p => !isDrum(p.voice);
export const lowVoices = [5, 18, 19, 35, 36, 44];
// What a planet does in its song, wherever it is. Drums and basses are known by their sound, so
// changing one changes its job. The others carry a `part`, or go by their galaxy in older songs.
export const jobOf = p =>
  isDrum(p.voice)
    ? 'drums'
    : lowVoices.includes(p.voice)
      ? 'bass'
      : (p.part ?? (p.track.index ? 'harmony' : 'melody'));
const jobNames = { melody: 'Melody', bass: 'Bass', harmony: 'Harmony', drums: 'Percussion' };
// The one or two things that a galaxy mostly does. A single planet doing something else is a guest.
export function roleOf(planets) {
  const count = job => planets.filter(p => jobOf(p) === job).length,
    main = Object.keys(jobNames)
      .filter(job => count(job) > 1)
      .sort((a, b) => count(b) - count(a))
      .slice(0, 2);
  return Object.keys(jobNames)
    .filter(job => main.includes(job))
    .map((job, i) => (i ? jobNames[job].toLowerCase() : jobNames[job]))
    .join(' & ');
}
export const PRESETS = presets.length,
  titles = presets.map(s => s.title);
export const note = (n, voice, period, start, chance = 100, level = 1) => ({
  n,
  voice,
  period,
  phase: 1 - (start % period || 1e-9) / period,
  on: true,
  chance,
  level,
  // Off until the song's form, or someone, brings it in.
  rests: false,
  moved: 0,
  early: 0,
  // null follows the galaxy.
  arp: null,
  octave: null,
  eachNote: false,
  // 'melody' or 'harmony', or null to go by the galaxy. See `jobOf`.
  part: null,
});
// A song's character, apart from its notes.
// The sounds that go on for seconds, and fill a song quickly.
const pads = [
  'Warm organ',
  'Bowed strings',
  'Synth brass',
  'Dusk pad',
  'Saw pad',
  'Square pad',
  'Triangle pad',
  'Sweep pad',
  'Choir pad',
  'Solar wind',
  'Android choir',
  'Star static',
  'Pulsar',
].map(name => instruments.indexOf(name));
export const isPad = p => pads.includes(p.voice);

export const PLAIN = {
  // Whether it moves through intros, drops and so on, and the seed that picks which.
  arranged: false,
  seed: 0,
  // How often it goes against the rules, from 0 to 1.
  daring: 0,
  // The bars its riff takes, and whether the rest of the melody answers it.
  phrase: 2,
  answers: false,
  // Whether the harmony can take over after a drop, and each time through changes something.
  shifts: false,
  // Whether the harmony's pads keep to the moments that need them, and sit out some parts.
  swells: false,
  // The chords it moves through, or null for one chord throughout. See harmony.js.
  chords: null,
};
export const characterOf = from =>
  Object.fromEntries(Object.keys(PLAIN).map(name => [name, from[name]]));
const isSmall = (x, most) => Number.isInteger(x) && Math.abs(x) <= most;
function readChords(c) {
  const fine =
    Array.isArray(c?.loop) &&
    c.loop.length > 0 &&
    c.loop.length <= 8 &&
    c.loop.every(chord => isSmall(chord?.step ?? chord?.jump, 6)) &&
    [1, 2, 4].includes(c.bars);
  if (!fine) return null;
  const loop = c.loop.map(({ step, jump }) => (jump === undefined ? { step } : { jump }));
  return { loop, bars: c.bars, blur: c.blur === true };
}
const readCharacter = s => ({
  arranged: s.arranged === true,
  seed: whole(s.seed, 0, 2 ** 31) ? s.seed : 0,
  daring: between(s.daring, 0, 1) ? s.daring : 0,
  phrase: [1, 2, 4].includes(s.phrase) ? s.phrase : 2,
  answers: s.answers === true,
  shifts: s.shifts === true,
  swells: s.swells === true,
  chords: readChords(s.chords),
});
export const arrange = (title, home, bpm, parts) => ({
  v: VERSION,
  title,
  bpm,
  home,
  drift: 0,
  beat: 0,
  ...PLAIN,
  parts: parts.map((notes, i) => ({
    num: 1,
    den: 1,
    ...home,
    arp: '0',
    octave: 0,
    eachNote: false,
    mute: false,
    level: LEVELS[i],
    beat: 0,
    notes,
  })),
});
export function preset(i) {
  const { title, root, scale, bpm, galaxies } = presets[i],
    song = arrange(
      title,
      { root, scale },
      bpm,
      galaxies.map(({ notes }) =>
        notes.map(([n, sound, ...rest]) => note(n, instruments.indexOf(sound), ...rest)),
      ),
    );
  galaxies.forEach(({ notes, octave = 'Off', ...settings }, i) =>
    Object.assign(song.parts[i], settings, { octave: octaves.findIndex(o => o[0] === octave) }),
  );
  return song;
}

const whole = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
const between = (x, a, b) => Number.isFinite(x) && x >= a && x <= b;
const keyed = k =>
  whole(k?.root, 0, 11) && typeof k.scale === 'string' && Object.hasOwn(scales, k.scale);
// Older songs do not say where the beat is. Find the place most planets agree on.
function findBeat(notes) {
  const ahead = notes.map(p => (1 - p.phase) * p.period),
    off = (a, b) => Math.abs(((((a - b) % 1) + 1.5) % 1) - 0.5);
  const score = c =>
    ahead.reduce((n, h) => n + (off(h, c) < 0.03 ? 2 : off(h, c) > 0.47 ? 1 : 0), 0);
  return (4 - (ahead.reduce((a, b) => (score(b) > score(a) ? b : a)) % 1)) % 1;
}
// Returns a complete, safe copy of a song, or throws a readable reason. V3 songs have no
// version number. Unknown instruments play as Meridian; `replaced` counts them.
export function readSong(s) {
  const need = (ok, why) => {
    if (!ok) throw Error(why);
  };
  need(s && typeof s === 'object', 'not a song');
  need((s.v ?? 0) <= VERSION, 'made with a newer Meridian');
  need(typeof s.title === 'string' && s.title.trim(), 'title');
  need(whole(s.bpm, 40, 160), 'tempo');
  need(keyed(s.home), 'key');
  need(Array.isArray(s.parts) && s.parts.length === 3, 'galaxies');
  let replaced = 0;
  const parts = s.parts.map(t => {
    need(keyed(t), 'scale');
    need(
      whole(t.num, 1, 320) &&
        whole(t.den, 1, 160) &&
        between((s.bpm * t.num) / t.den, 10 - 1e-9, 320 + 1e-9),
      'galaxy tempo',
    );
    need(isArp(t.arp), 'arpeggio');
    need(between(t.level, 0, 1), 'volume');
    need(Array.isArray(t.notes) && t.notes.length === 6, 'planets');
    return {
      num: t.num,
      den: t.den,
      root: t.root,
      scale: t.scale,
      arp: t.arp,
      octave: whole(t.octave, 0, octaves.length - 1) ? t.octave : 0,
      eachNote: t.eachNote === true,
      mute: t.mute === true,
      level: t.level,
      beat: between(t.beat, 0, 4) ? t.beat : null,
      notes: t.notes.map(p => {
        need(whole(p?.n, LOW, HIGH), 'pitch');
        need(whole(p.period, 1, 64), 'orbit');
        need(between(p.phase, 0, 1), 'position');
        need(whole(p.voice, 0, 9999), 'sound');
        need(p.chance === undefined || whole(p.chance, 0, 100), 'hit chance');
        need(p.level === undefined || between(p.level, 0, 1.5), 'planet volume');
        need((p.arp ?? null) === null || isArp(p.arp), 'planet arpeggio');
        const known = p.voice < instruments.length;
        if (!known) replaced++;
        return {
          n: p.n,
          voice: known ? p.voice : 0,
          period: p.period,
          phase: p.phase % 1,
          on: p.on !== false,
          rests: p.on === false && p.rests === true,
          chance: p.chance ?? 100,
          level: p.level ?? 1,
          moved: whole(p.moved, -6, 6) ? p.moved : 0,
          early: between(p.early, -32, 32) ? p.early : 0,
          arp: p.arp ?? null,
          octave: whole(p.octave, 0, octaves.length - 1) ? p.octave : null,
          eachNote: p.eachNote === true,
          part: ['melody', 'harmony'].includes(p.part) ? p.part : null,
        };
      }),
    };
  });
  const known = between(s.beat, 0, 48);
  for (const t of parts)
    t.beat = known
      ? (t.beat ?? 0)
      : findBeat(parts.filter(u => u.num * t.den === t.num * u.den).flatMap(u => u.notes));
  const beat = known ? s.beat : (parts.find(t => t.num === t.den) ?? parts[0]).beat;
  const tale =
    typeof s.tale === 'string' && s.tale !== s.title ? { tale: s.tale.slice(0, 60) } : {};
  return {
    song: {
      v: VERSION,
      title: s.title.slice(0, 60),
      ...tale,
      bpm: s.bpm,
      home: { root: s.home.root, scale: s.home.scale },
      drift: whole(s.drift, -11, 11) ? s.drift : 0,
      beat,
      ...readCharacter(s),
      parts,
    },
    replaced,
  };
}
const attempt = raw => {
  try {
    return { raw, ...readSong(raw) };
  } catch (e) {
    return { raw, why: e.message };
  }
};
// Two entries are the same song whether or not it is on the main page.
const same = (a, b) => {
  const bare = s => JSON.stringify(s, (k, v) => (k === 'main' ? undefined : v));
  return bare(a) === bare(b);
};
// The music alone, so a renamed song is still recognized.
const music = raw => {
  const { title, tale, ...rest } = readSong(raw).song;
  return JSON.stringify(rest);
};
function readBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw Error('This file is not a Meridian backup.');
  }
  if (data?.format > 1) throw Error('This backup was made with a newer Meridian.');
  const songs = Array.isArray(data) ? data : data?.app === 'Meridian' ? data.songs : null;
  if (!Array.isArray(songs)) throw Error('This file is not a Meridian backup.');
  return { songs, current: data.current, unsaved: data.unsaved };
}

// Named songs. Entries that cannot be read stay in storage and in backups untouched.
export class Library {
  static KEY = 'meridian.test.saved.1';
  static RESCUE = 'meridian.test.recovered.';
  constructor(store) {
    this.store = store;
    this.rescued = false;
  }
  raw() {
    const text = this.store.getItem(Library.KEY);
    if (text === null) return [];
    try {
      const list = JSON.parse(text);
      if (Array.isArray(list)) return list;
    } catch {}
    // Unreadable as a whole: set the original aside before anything can replace it.
    let i = 1;
    while (![null, text].includes(this.store.getItem(Library.RESCUE + i))) i++;
    this.store.setItem(Library.RESCUE + i, text);
    this.store.setItem(Library.KEY, '[]');
    this.rescued = true;
    return [];
  }
  write(list) {
    this.store.setItem(Library.KEY, JSON.stringify(list));
  }
  list() {
    return this.raw().map(attempt);
  }
  title(wanted, list, except) {
    const taken = new Set(list.filter(s => s !== except).map(s => s?.title));
    let name = wanted,
      i = 2;
    while (taken.has(name)) name = wanted + ' (' + i++ + ')';
    return name;
  }
  save(song, wanted) {
    const list = this.raw(),
      title = this.title(wanted.trim() || song.title, list),
      tale = song.tale ?? song.title;
    this.write([{ ...song, title, ...(tale !== title && { tale }) }, ...list]);
    return title;
  }
  rename(raw, wanted) {
    const list = this.raw(),
      found = list.find(s => same(s, raw));
    if (!found || !wanted.trim()) return null;
    found.tale ??= found.title;
    found.title = this.title(wanted.trim().slice(0, 40), list, found);
    this.write(list);
    return found.title;
  }
  // Puts a song at the end of the main page's list, or takes it off.
  feature(raw, on) {
    const list = this.raw(),
      found = list.find(s => same(s, raw));
    if (!found) return;
    if (on) found.main = 1 + Math.max(0, ...list.map(s => Number(s?.main) || 0));
    else delete found.main;
    this.write(list);
  }
  remove(raw) {
    const list = this.raw(),
      i = list.findIndex(s => same(s, raw));
    if (i < 0) return false;
    list.splice(i, 1);
    this.write(list);
    return true;
  }
  // `unsaved` says the open mix has changes that are in no saved song.
  backup(current, unsaved) {
    return JSON.stringify(
      {
        app: 'Meridian',
        format: 1,
        saved: new Date().toISOString(),
        current,
        unsaved,
        songs: this.raw(),
      },
      null,
      1,
    );
  }
  // Adds the songs that are not here yet. Each saved song accounts for one in the backup, under
  // any name, so restoring twice adds nothing while a deliberate copy still comes back.
  restore(text) {
    const { songs } = readBackup(text),
      list = this.raw(),
      fresh = [],
      count = { added: 0, already: 0, unreadable: 0 };
    const free = new Set(list),
      wanted = [];
    const claim = test => {
      for (const s of free)
        if (test(s)) {
          free.delete(s);
          return true;
        }
      return false;
    };
    songs.forEach((raw, i) => {
      if (claim(s => same(s, raw)) || songs.slice(0, i).some(s => same(s, raw))) count.already++;
      else if (attempt(raw).why) count.unreadable++;
      else wanted.push(raw);
    });
    const left = [...free].filter(s => !attempt(s).why).map(music);
    for (const raw of wanted) {
      const at = left.indexOf(music(raw));
      if (at >= 0) {
        left.splice(at, 1);
        count.already++;
      } else {
        fresh.push({ ...raw, title: this.title(raw.title, [...list, ...fresh]) });
        count.added++;
      }
    }
    if (fresh.length) this.write([...fresh, ...list]);
    return count;
  }
  // The mix that was open when the backup was made, if it would otherwise be lost.
  openMix(text) {
    const { current, unsaved } = readBackup(text),
      { song } = attempt(current);
    if (unsaved === false || !song) return null;
    const own = music(current);
    return this.list().some(s => s.song && music(s.raw) === own) ? null : song;
  }
}
