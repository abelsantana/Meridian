// About this song: its description, its key, and moving the whole song up or down.
import { wrap } from '../core.js';
import { piece, scene } from '../words.js';
import { el, make } from './dom.js';
import { mix, openTrack, tracks } from './session.js';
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
}
el.moveDown.onclick = () => moveSong(-1);
el.moveUp.onclick = () => moveSong(1);
el.moveHome.onclick = () => moveSong(-mix.drift);
