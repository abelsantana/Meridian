// Presets, generated arrangements, the song format and the saved library.
import { scales, octaves, LOW, HIGH } from './core.js';
export const VERSION = 1,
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
export const lowVoices = [5, 18, 19];
const scores = [
  [
    'Slow Bloom',
    2,
    'Major',
    78,
    [78, 76, 69, 66, 62, 50],
    [3, 4, 5, 6, 8, 12],
    [1.5, 3, 2, 4.5, 6, 0],
  ],
  [
    'Night Ferry',
    9,
    'Natural minor',
    62,
    [79, 76, 72, 67, 57, 45],
    [5, 3, 7, 8, 10, 16],
    [3, 1, 4, 6, 2, 0],
  ],
  [
    'Sun Dogs',
    7,
    'Major',
    114,
    [81, 79, 74, 71, 64, 43],
    [2, 3, 4, 5, 6, 8],
    [1, 2.5, 3, 1.5, 4, 0],
  ],
];
export const PRESETS = scores.length,
  titles = scores.map(s => s[0]);
const note = (n, voice, period, start, chance = 100) => ({
  n,
  voice,
  period,
  phase: 1 - (start % period || 1e-9) / period,
  on: true,
  chance,
  level: 1,
  moved: 0,
});
const arrange = (title, home, bpm, parts) => ({
  v: VERSION,
  title,
  bpm,
  home,
  drift: 0,
  beat: 0,
  parts: parts.map((notes, i) => ({
    num: 1,
    den: 1,
    ...home,
    arp: '0',
    octave: 0,
    mute: false,
    level: LEVELS[i],
    beat: 0,
    notes,
  })),
});
export function preset(i) {
  const [title, root, scale, bpm, pitches, periods, starts] = scores[i],
    bass = 36 + root;
  return arrange(
    title,
    { root, scale },
    bpm,
    [
      [pitches, periods, starts, [1, 6, 0, 1, 6, 0]],
      [
        [bass + 24, bass + 19, bass + 12, bass + 7, bass + 12, bass],
        [6, 8, 12, 16, 4, 8],
        [3, 6, 4, 10, 2, 0],
        [3, 2, 2, 3, 5, 5],
      ],
      [
        [62, 54, 58, 51, 49, 43],
        [1, 2, 4, 4, 8, 8],
        [0.5, 0, 1, 3, 6.5, 7.5],
        [9, 7, 8, 8, 10, 10],
      ],
    ].map(([ns, times, at, sounds]) => ns.map((n, j) => note(n, sounds[j], times[j], at[j]))),
  );
}
export function composeSong(random = Math.random) {
  const int = n => Math.floor(random() * n),
    pick = a => a[int(a.length)],
    choose = (...a) => pick(a);
  const title =
    choose('Blue', 'Low', 'Soft', 'Pale', 'Red', 'Cold', 'Gold', 'Deep', 'Slow', 'Still') +
    ' ' +
    choose('Tide', 'Moon', 'Drift', 'Lake', 'Rain', 'Dawn', 'Dust', 'Glow', 'Haze', 'Sea');
  const root = int(12),
    scale = choose('Major', 'Natural minor', 'Dorian', 'Minor pentatonic', 'Major pentatonic');
  const steps = scales[scale],
    bass = 36 + root,
    third = steps.find(x => x >= 3),
    fifth = 7;
  const tones = [0, third, fifth, ...steps.filter(x => x > 7)],
    up = (a, b) => a - b;
  const melody = [
    choose(2, 3, 4),
    choose(3, 4, 5),
    choose(4, 5, 6),
    choose(6, 7, 8),
    choose(8, 10, 12),
    choose(12, 16),
  ].sort(up);
  const slow = [
    choose(4, 6),
    choose(6, 8),
    choose(8, 12),
    choose(8, 16),
    choose(12, 16),
    choose(16, 24),
  ].sort(up);
  const drums = [1, choose(2, 4), 4, choose(4, 8), 8, choose(8, 16)];
  const pair = choose([0, 1], [6, 11], [13, 15], [14, 0], [12, 6], [1, 13], [25, 11], [26, 6]),
    pad = choose(2, 3, 16, 17),
    low = choose(...lowVoices);
  return arrange(title, { root, scale }, choose(62, 68, 72, 76, 80, 84, 88, 96, 104), [
    melody.map((period, j) =>
      note(
        bass + (j < 3 ? 24 : 12) + pick(j % 2 ? steps : tones),
        pick(pair),
        period,
        int(period * 2) / 2,
      ),
    ),
    slow.map((period, j) =>
      note(
        bass + (j < 4 ? 12 : 0) + (j === 5 ? 0 : choose(0, fifth, j < 4 ? third : 0)),
        j < 4 ? choose(pad, 0) : low,
        period,
        j === 5 ? 0 : int(period),
      ),
    ),
    drums.map((period, j) =>
      note(
        [62, 49, 58, 53, 47, 42][j],
        [choose(9, 22), 7, choose(8, 23), choose(8, 9, 10, 21), choose(7, 10, 20), choose(10, 24)][
          j
        ],
        period,
        [
          choose(0.25, 0.5, 0.75),
          0,
          choose(1, 3),
          choose(1.5, 2.5, 3, 3.5),
          choose(2, 4.5, 6),
          choose(3.5, 5.5, 7.5),
        ][j],
        [choose(40, 55, 65), 100, choose(80, 90, 100), choose(35, 60, 70), 50, 30][j],
      ),
    ),
  ]);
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
    need(['0', '1', '2', '3'].includes(t.arp), 'arpeggio');
    need(between(t.level, 0, 1), 'volume');
    need(Array.isArray(t.notes) && t.notes.length === 6, 'planets');
    return {
      num: t.num,
      den: t.den,
      root: t.root,
      scale: t.scale,
      arp: t.arp,
      octave: whole(t.octave, 0, octaves.length - 1) ? t.octave : 0,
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
        const known = p.voice < instruments.length;
        if (!known) replaced++;
        return {
          n: p.n,
          voice: known ? p.voice : 0,
          period: p.period,
          phase: p.phase % 1,
          on: p.on !== false,
          chance: p.chance ?? 100,
          level: p.level ?? 1,
          moved: whole(p.moved, -6, 6) ? p.moved : 0,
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
  static KEY = 'meridian.v3.saved.1';
  static RESCUE = 'meridian.v3.recovered.';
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
