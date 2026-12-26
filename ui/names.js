// The names in the visualizer's corner.
import { isPitched } from '../songs.js';
import { el } from './dom.js';
import { mix, openTrack, page } from './session.js';
import { look } from './looks.js';

// The visualizer's views: all together, then each galaxy.
export const viewNow = () => (page.wide ? 0 : page.world + 1);

// What a galaxy is playing now, which can differ from the part it started with.
function partOf(track) {
  const pitched = track.planets.filter(isPitched);
  if (!pitched.length) return 'Rhythm & percussion';
  if (track.index < 2 || pitched.some(p => p.part)) return track.role;
  const middle = pitched.reduce((sum, p) => sum + p.n, 0) / pitched.length;
  return middle < 56 ? 'Bass & harmony' : 'Melody';
}
export function showNames() {
  const { wide, showing } = page,
    track = openTrack();
  el.showSong.textContent = wide ? '' : mix.title;
  el.showName.textContent = wide ? mix.title : track.name;
  el.showPart.textContent = wide ? '' : partOf(track);
  el.showInfo.style.setProperty('--ink', wide ? '#ffdc9e' : look(track).ink);
  [...el.views.children].forEach((dot, i) => dot.setAttribute('aria-pressed', i === viewNow()));
  if (!showing) return;
  // As large as fits.
  let size = 38;
  do el.showName.style.fontSize = size + 'px';
  while (el.showName.scrollWidth > el.showName.clientWidth + 1 && --size > 14);
}
