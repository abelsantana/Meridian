// Opens songs. Presets, saved songs, new songs and the working mix all load here.
import { ratioOf } from '../core.js';
import { PRESETS, readSong } from '../songs.js';
import { memory, KEYS } from './storage.js';
import { capture, clock, engine, mix, page, tracks } from './session.js';
import { look } from './looks.js';
import { showRates } from './readouts.js';
import { setVolume, showTracks } from './rack.js';
import { focusTrack } from './focus.js';
import { remember } from './working.js';

export function load(song, origin) {
  page.drag = null;
  engine.replace(() => {
    Object.assign(mix, {
      title: song.title,
      tale: song.tale ?? song.title,
      home: { ...song.home },
      drift: song.drift,
      start: origin,
      edited: false,
    });
    clock.bpm = song.bpm;
    clock.total = song.beat;
    for (const track of tracks) {
      const { notes, ...settings } = song.parts[track.index];
      Object.assign(track, settings);
      look(track).marks = [];
      for (const p of track.planets) {
        Object.assign(p, notes[p.index]);
        look(p).heard = 0;
      }
    }
    mix.matched = tracks.every(ratioOf);
  });
  showTracks();
  describe();
  showRates();
  focusTrack(page.wide ? -1 : page.world);
  remember();
}
// Keeps one step back. Browsing untouched presets does not push out an edited mix.
export function change(song, origin, unsaved = false) {
  if (mix.edited || !mix.previous) mix.previous = { song: capture(), start: mix.start };
  load(song, origin);
  mix.edited = unsaved;
}
export function bringBack() {
  const { song, start } = mix.previous;
  mix.previous = { song: capture(), start: mix.start };
  load(song, start);
  mix.edited = true;
  remember();
}

// The title on the lock screen.
export function describe() {
  if (!navigator.mediaSession || !window.MediaMetadata) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: mix.title,
    artist: 'Meridian',
    artwork: [{ src: 'icons/512.png', sizes: '512x512', type: 'image/png' }],
  });
}

// Opens the mix from the last visit. Returns whether there was one that could be read.
export function recall() {
  const safeStart = start =>
    Number.isInteger(start) && start >= 0 && start < PRESETS
      ? start
      : {
          song: readSong(start.song).song,
          near: typeof start.near === 'string' ? start.near : 'p0',
        };
  try {
    const saved = JSON.parse(memory.get(KEYS.working));
    if (saved?.v !== 1) return false;
    const { song } = readSong(saved.song);
    let origin = 0;
    try {
      origin = safeStart(saved.start);
    } catch {}
    try {
      if (saved.previous)
        mix.previous = {
          song: readSong(saved.previous.song).song,
          start: safeStart(saved.previous.start),
        };
    } catch {}
    if (saved.volume >= 0 && saved.volume <= 100) setVolume(saved.volume);
    load(song, origin);
    mix.edited = !!saved.edited;
    return true;
  } catch {
    return false;
  }
}
