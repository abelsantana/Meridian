// The songs the main page's arrows move through: built-in songs that are switched on, then
// starred saved songs. Each has a key.
import { preset, PRESETS, titles } from '../songs.js';
import { memory, KEYS } from './storage.js';
import { library, mix } from './session.js';

export const builtIn = Array.from({ length: PRESETS }, (_, i) => i);
export function presetsOn() {
  try {
    const on = JSON.parse(memory.get(KEYS.main));
    if (Array.isArray(on)) return builtIn.filter(i => on.includes(i));
  } catch {}
  return builtIn;
}
export const setPresetsOn = list => memory.set(KEYS.main, JSON.stringify(list));

const savedKey = title => 's:' + title;
// What Restart returns to for a song that is not built in.
export const originOf = song => ({ song, near: savedKey(song.title) });

export function mainSongs() {
  let saved = [];
  try {
    saved = library
      .list()
      .filter(s => s.song && s.raw.main)
      .sort((a, b) => a.raw.main - b.raw.main);
  } catch {}
  return [
    ...presetsOn().map(i => ({
      key: 'p' + i,
      name: titles[i],
      open: () => ({ song: preset(i), origin: i }),
    })),
    ...saved.map(({ song }) => ({
      key: savedKey(song.title),
      name: song.title,
      open: () => ({ song, origin: originOf(song) }),
    })),
  ];
}
// Whether the open song is, or came from, this saved one.
export const isOpen = title => openKey() === savedKey(title);
const openKey = () => (typeof mix.start === 'number' ? 'p' + mix.start : mix.start.near);

// The song before or after the open one, going around at the ends.
export function neighborSong(step) {
  const list = mainSongs(),
    count = list.length;
  if (!count) return null;
  const at = list.findIndex(s => s.key === openKey()),
    to = at < 0 ? (step > 0 ? 0 : count - 1) : (at + step + count) % count;
  return { ...list[to], number: to + 1, count };
}
