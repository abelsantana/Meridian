// The song that is open, the engine that plays it and which part of it is on screen.
// Nothing here knows how a galaxy looks. Colors, buttons and drawings are in looks.js.
import { wrap, frac } from '../core.js';
import { VERSION, LEVELS, Library, PLAIN, characterOf, roleOf } from '../songs.js';
import { Engine } from '../audio.js';
import { memory, KEYS } from './storage.js';

const galaxies = ['Milky Way', 'Andromeda', 'Whirlpool'];
export const tracks = galaxies.map((name, index) => {
  const track = {
    index,
    name,
    mute: false,
    level: LEVELS[index],
    // It goes by what the planets are doing now.
    get role() {
      return roleOf(track.planets);
    },
  };
  track.planets = Array.from({ length: 6 }, (_, index) => ({ track, index }));
  return track;
});
export const engine = new Engine(tracks);
export const clock = engine.clock;
// iPhone and iPad pass the lock screen's next and previous only to a media element. An iPad can
// call itself a Mac, but no Mac has a touch screen.
const { userAgent, maxTouchPoints } = navigator,
  handheld =
    /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 0);
engine.element = (memory.get(KEYS.route) ?? (handheld ? 'element' : 'direct')) === 'element';

// Unlike `memory`, the library reports why something could not be stored.
export const library = new Library({
  getItem: key => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
});

// The open mix, apart from what each galaxy plays.
export const mix = {
  title: '',
  // The title it was first made with, which chooses its description.
  tale: '',
  home: { root: 2, scale: 'Major' },
  // Semitones the whole song has moved since it began.
  drift: 0,
  // Whether it is arranged, how daring it is, its chords and so on. See songs.js.
  ...PLAIN,
  // What Restart returns to: a preset's number, or a song with the key of its place in the list.
  start: 0,
  previous: null,
  edited: false,
  // Beat Lock.
  matched: true,
};

// What is on screen: all galaxies or one of them, in the visualizer or not.
export const page = { wide: true, world: 0, showing: false, drag: null };
export const openTrack = () => tracks[page.world];
export const openPlanets = () => openTrack().planets;

// The open mix as a song, exactly where it is now.
export function capture(title = mix.title) {
  const now = engine.now(),
    beats = rate => ((now - clock.t0) * rate) / 60;
  return {
    v: VERSION,
    title,
    ...(mix.tale !== title && { tale: mix.tale }),
    bpm: clock.bpm,
    home: { ...mix.home },
    drift: mix.drift,
    beat: wrap(clock.beatAt(now), 48),
    ...characterOf(mix),
    parts: tracks.map(track => ({
      num: track.num,
      den: track.den,
      root: track.root,
      scale: track.scale,
      arp: track.arp,
      octave: track.octave,
      eachNote: track.eachNote,
      mute: track.mute,
      level: track.level,
      beat: wrap(track.beat + beats(clock.rate(track)), 4),
      notes: track.planets.map(p => ({
        n: p.n,
        voice: p.voice,
        period: p.period,
        phase: frac(clock.at(p, now)),
        on: p.on,
        rests: p.rests,
        chance: p.chance,
        level: p.level,
        moved: p.moved,
        early: p.early,
        arp: p.arp,
        octave: p.octave,
        eachNote: p.eachNote,
        part: p.part,
      })),
    })),
  };
}
