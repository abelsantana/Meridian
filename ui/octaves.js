// Moving notes by whole octaves, and back to where they were when the song began.
// `moved` counts how many octaves a planet has gone since then.
import { HIGH, LOW } from '../core.js';
import { isPitched } from '../songs.js';
import { engine } from './session.js';
import { showPlanet } from './looks.js';
import { edit } from './editing.js';
import { flash } from './stage.js';

const inRange = n => n >= LOW && n <= HIGH;
function show(planets) {
  planets.forEach(showPlanet);
  engine.preview(planets[0]);
  flash(planets[0]);
}
// All of them move, or none do. Returns why not, if they could not.
export function moveOctave(planets, semitones) {
  const pitched = planets.filter(isPitched),
    stuck = pitched.find(p => !inRange(p.n + semitones));
  if (!pitched.length) return 'Drums have no octave to change.';
  if (stuck) {
    const end = semitones > 0 ? 'highest' : 'lowest';
    return 'Planet ' + (stuck.index + 1) + ' is already in the ' + end + ' octave.';
  }
  edit(() => {
    for (const p of pitched) {
      p.n += semitones;
      p.moved += semitones / 12;
    }
  });
  show(pitched);
  return '';
}
export function restoreOctave(planets) {
  const away = planets.filter(p => p.moved && isPitched(p) && inRange(p.n - 12 * p.moved));
  if (!away.length) return;
  edit(() => {
    for (const p of away) {
      p.n -= 12 * p.moved;
      p.moved = 0;
    }
  });
  show(away);
}
export const fromStart = moved =>
  !moved
    ? 'as the song began'
    : Math.abs(moved) +
      ' octave' +
      (Math.abs(moved) > 1 ? 's' : '') +
      (moved > 0 ? ' above' : ' below') +
      ' the start';
