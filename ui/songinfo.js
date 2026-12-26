// About this song: its description, its key and chords, and moving the whole song up or down.
import { wrap } from '../core.js';
import { chooserFrom, tuneOf } from '../compose.js';
import { chordName, harmonyOf, writeChords } from '../harmony.js';
import { jobOf } from '../songs.js';
import { Form } from '../form.js';
import { piece, scene } from '../words.js';
import { el, make } from './dom.js';
import { clock, engine, mix, openTrack, tracks } from './session.js';
import { look, showPlanet } from './looks.js';
import { hasNotes } from './layout.js';
import { edit } from './editing.js';
import { canMove, pitchedPlanets, showKey } from './key.js';
import { titleSwiped } from './browse.js';

el.title.onclick = el.keyInfo.onclick = () => {
  if (titleSwiped()) return;
  showKey();
  el.aboutTitle.textContent = mix.title;
  el.aboutMood.textContent = scene(mix.tale, mix.home);
  el.pieces.replaceChildren(
    ...tracks.map(track => {
      const name = make('b', { textContent: track.name + ' · ' + track.role });
      name.style.color = look(track).ink;
      return make('p', {}, name, piece(mix.tale, track.index, track, mix.home));
    }),
  );
  showChords();
  showShifts();
  el.keyGuide.showModal();
  el.keyGuide.scrollTop = 0;
};

export function moveSong(semitones) {
  if (!canMove(semitones)) return;
  edit(() => {
    for (const p of pitchedPlanets()) p.n += semitones;
    for (const track of tracks.filter(hasNotes)) track.root = wrap(track.root + semitones, 12);
    mix.home = { ...mix.home, root: wrap(mix.home.root + semitones, 12) };
    mix.drift += semitones;
  });
  el.rootNote.value = openTrack().root;
  for (const track of tracks) track.planets.forEach(showPlanet);
  showKey();
  showChords();
}
el.moveDown.onclick = () => moveSong(-1);
el.moveUp.onclick = () => moveSong(1);
el.moveHome.onclick = () => moveSong(-mix.drift);

// ---- Chords -------------------------------------------------------------
function showChords() {
  const { chords, home } = mix;
  el.chordLine.textContent = chords
    ? chords.loop.map(chord => chordName(chord, home)).join(' → ') +
      (chords.bars > 1 ? ' · ' + chords.bars + ' bars each' : ' · a bar each') +
      '. The harmony and the bass move with them, and are picked to suit the melody.'
    : 'One chord throughout. New chords make the harmony and the bass move.';
  el.oneChord.disabled = !chords;
}
const sung = track => track.planets.filter(p => jobOf(p) === 'melody');
function setChords(chords) {
  edit(() => {
    mix.chords = chords;
    engine.harmony = harmonyOf(mix);
  });
  showChords();
}
el.newChords.onclick = () =>
  setChords(
    writeChords(mix.home, clock.bpm, mix.daring, chooserFrom(), tuneOf(tracks.flatMap(sung))),
  );
el.oneChord.onclick = () => setChords(null);

// ---- Shifts ---------------------------------------------------------------
function showShifts() {
  el.shifts.setAttribute('aria-pressed', mix.shifts);
  el.shifts.textContent = 'Shifts ' + (mix.shifts ? 'on' : 'off');
  el.shifts.disabled = !mix.arranged;
  el.shiftLine.textContent = !mix.arranged
    ? 'Turn on Arrange to let this song change each time through.'
    : mix.shifts
      ? 'The melody, groove or drums change each time through, and the harmony can take over after a drop. Your notes stay as they are.'
      : 'The melody, groove and drums stay the same each time through.';
}
el.shifts.onclick = () => {
  mix.shifts = !mix.shifts;
  edit(() => {
    const { bpm, total: beat } = clock;
    engine.form = new Form({ ...mix, bpm, beat, midway: true });
  });
  showShifts();
};
