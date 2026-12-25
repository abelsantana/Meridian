// The Harmonies page: scale, notes, arpeggios and octaves of the open galaxy.
import { HIGH, LOW, noteName, pitchName, scaleNotes, scales } from '../core.js';
import { canMoveEachNote } from '../movement.js';
import { drumLabels, isPitched } from '../songs.js';
import { el, make } from './dom.js';
import { engine, openPlanets, openTrack } from './session.js';
import { look, portrait, showPlanet } from './looks.js';
import { draw, flash } from './stage.js';
import { edit } from './editing.js';
import { followKey, showKey } from './key.js';
import { fillArps, fillMoves, fillOctaves } from './movement.js';
import { fromStart, moveOctave, restoreOctave } from './octaves.js';

for (let n = 0; n < 12; n++) {
  const sharp = pitchName(n),
    flat = pitchName(n, { root: 5, scale: 'Major' });
  el.rootNote.add(new Option(sharp === flat ? sharp : sharp + ' / ' + flat, n));
}
for (const name in scales) el.mode.add(new Option(name, name));
fillArps(el.arp);
fillOctaves(el.octave);
fillMoves(el.moves);

el.mix.onclick = () => {
  const track = openTrack();
  el.mixTitle.textContent = track.name + ' · ' + track.role;
  el.rowTip.textContent = '';
  showNotes();
  showKey();
  el.mixer.showModal();
};

// Repeated rolls keep aiming at the register the galaxy had before the first one.
const registers = new WeakMap();
const notesOf = planets => planets.map(p => p.n).join();
export function setScale(random) {
  const track = openTrack(),
    { planets } = track,
    pitched = planets.filter(isPitched),
    used = (pitched.length ? pitched : planets).map(p => p.n),
    last = registers.get(track),
    center =
      last?.notes === notesOf(planets)
        ? last.center
        : used.reduce((sum, n) => sum + n) / used.length,
    notes = scaleNotes(track, center, random);
  edit(() => {
    planets.forEach((p, i) => Object.assign(p, { n: notes[i], moved: 0 }));
    followKey();
  });
  registers.set(track, { center, notes: notes.join() });
  planets.forEach(showPlanet);
  showNotes();
  engine.preview(planets[2]);
  draw();
}
el.scaleBtn.onclick = () => setScale();
el.roll.onclick = () => setScale(Math.random);

function choose(field, value) {
  edit(() => (openTrack()[field] = value));
  openPlanets().forEach(showPlanet);
  showNotes();
}
el.rootNote.onchange = () => choose('root', +el.rootNote.value);
el.mode.onchange = () => choose('scale', el.mode.value);
el.arp.onchange = () => choose('arp', el.arp.value);
el.octave.onchange = () => {
  for (const p of openPlanets()) look(p).heard = 0;
  choose('octave', +el.octave.value);
};
el.moves.onchange = () => choose('eachNote', el.moves.value === 'note');
function showMovement() {
  const planets = openPlanets().filter(isPitched),
    own = planets.filter(p => p.arp !== null || p.octave !== null).map(p => p.index + 1);
  el.movesRow.hidden = !planets.some(p => p.octave === null && canMoveEachNote(p));
  el.ownMoves.textContent = !own.length
    ? ''
    : own.length > 1
      ? 'Planets ' +
        own.slice(0, -1).join(', ') +
        ' and ' +
        own.at(-1) +
        ' move in their own way, set in Celestials.'
      : 'Planet ' + own[0] + ' moves in its own way, set in Celestials.';
}

el.octDown.onclick = () => shift(-12);
el.octUp.onclick = () => shift(12);
function shift(semitones) {
  el.rowTip.textContent = moveOctave(openPlanets(), semitones);
  showNotes();
}
el.octHome.onclick = () => {
  restoreOctave(openPlanets());
  showNotes();
};
function showOctave() {
  const pitched = openPlanets().filter(isPitched),
    together = pitched.every(p => p.moved === pitched[0].moved);
  el.octNow.textContent = !pitched.length
    ? 'Drums have no octave.'
    : (together ? 'Notes are ' + fromStart(pitched[0].moved) : 'Mixed: some notes have moved') +
      '.';
  el.octHome.hidden = !pitched.some(p => p.moved);
}

// A preview button and a note menu for each planet.
function showNotes() {
  showOctave();
  showMovement();
  el.rows.replaceChildren(...openPlanets().map(noteRow));
}
function noteRow(p) {
  const label = 'Planet ' + (p.index + 1),
    sound = isPitched(p) ? '' : ' · ' + drumLabels[p.voice],
    listen = make('button', { ariaLabel: 'Preview ' + label }, portrait(p)),
    pitch = make('select', { ariaLabel: label + ' note' });
  listen.onclick = () => {
    engine.preview(p);
    flash(p);
  };
  for (let n = LOW; n <= HIGH; n++) pitch.add(new Option(noteName(n, p.track) + sound, n));
  pitch.value = p.n;
  pitch.onchange = () => {
    edit(() => Object.assign(p, { n: +pitch.value, moved: 0 }));
    showPlanet(p);
    showOctave();
    engine.preview(p);
  };
  return make('div', {}, listen, pitch);
}
