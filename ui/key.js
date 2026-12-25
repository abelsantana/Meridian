// The song's key: how it is shown, and how it follows the galaxies.
import { canShift, compareNotes, heardPlanets, keyName, pitchName, pitchSet } from '../core.js';
import { reach } from '../movement.js';
import { isPitched } from '../songs.js';
import { el } from './dom.js';
import { memory, KEYS } from './storage.js';
import { mix, openTrack, page, tracks } from './session.js';
import { hasNotes } from './layout.js';
import { relayout, stage } from './stage.js';

export const pitchedPlanets = () => tracks.flatMap(track => track.planets.filter(isPitched));
export const canMove = by =>
  canShift(
    pitchedPlanets().map(p => p.n),
    by,
    mix.drift,
  );

const sounding = track =>
  heardPlanets(track)
    .filter(isPitched)
    .flatMap(p => reach(p).map(step => p.n + step));

export function showKey() {
  const { home } = mix,
    key = pitchSet(home),
    name = keyName(home),
    mixed = compareNotes(tracks.flatMap(sounding), key).outside.length > 0,
    added = compareNotes(pitchSet(openTrack()), key).outside,
    short = name.replace('pentatonic', 'pent.').replace('harmonic minor', 'harm. min.');
  el.keyInfo.textContent = short + (mixed ? ' · mixed' : '');
  el.keyInfo.setAttribute('aria-label', 'Song key: ' + el.keyInfo.textContent);
  el.scaleFit.dataset.extra = added.length > 0;
  el.scaleFit.textContent = added.length
    ? 'Adds ' + added.map(n => pitchName(n, home)).join(' · ') + ' to the song’s key, ' + name
    : 'Fits the song’s key, ' + name;
  el.homeTitle.textContent = name;
  showMoves();
  // Once someone has opened a galaxy, the main page stops suggesting it.
  if (!page.wide) memory.set(KEYS.found, 'yes');
  el.hint.textContent =
    page.wide && !memory.get(KEYS.found) ? 'Tap a galaxy to edit its six planets' : '';
  if (!page.wide && stage.layout && stage.layout.places[0].tuned !== hasNotes(openTrack()))
    relayout();
}

function showMoves() {
  const { drift } = mix;
  el.moveDown.disabled = !canMove(-1);
  el.moveUp.disabled = !canMove(1);
  el.moveHome.hidden = !drift || !canMove(-drift);
  el.moveHint.textContent = !pitchedPlanets().length
    ? 'All planets are percussion.'
    : drift
      ? Math.abs(drift) +
        ' semitone' +
        (Math.abs(drift) === 1 ? '' : 's') +
        (drift > 0 ? ' above' : ' below') +
        ' where the song began'
      : 'Where the song began';
}

// Once every pitched galaxy shares a scale, that is the song's key.
export function followKey() {
  const [first, ...rest] = tracks.filter(hasNotes);
  if (first && rest.every(track => track.root === first.root && track.scale === first.scale))
    mix.home = { root: first.root, scale: first.scale };
}
