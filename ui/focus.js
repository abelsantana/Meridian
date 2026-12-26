// Which galaxy is open, and the heading and controls that go with it.
import { el } from './dom.js';
import { mix, openTrack, page, tracks } from './session.js';
import { look } from './looks.js';
import { neighborSong } from './songlist.js';
import { showNames } from './names.js';
import { showKey } from './key.js';
import { relayout } from './stage.js';

export const neighborGalaxy = step => tracks[(page.world + step + 3) % 3];

// Long names get smaller letters rather than being cut off, down to a size that is still a title.
const SMALLEST = 0.5;
function fitTitle() {
  const { style } = el.title,
    text = document.createRange();
  text.selectNodeContents(el.title);
  style.fontSize = style.lineHeight = '';
  const { fontSize, lineHeight } = getComputedStyle(el.title),
    usual = parseFloat(fontSize);
  let size = usual;
  // Letters don't shrink evenly in every browser, so it looks again after each try.
  for (let tries = 0; tries < 5 && size > usual * SMALLEST; tries++) {
    const share = (el.title.parentElement.clientWidth - 2) / text.getBoundingClientRect().width;
    if (!(share < 1)) return;
    size = Math.max(usual * SMALLEST, Math.floor(size * share * 10) / 10 - 0.1);
    style.fontSize = size + 'px';
    // The row keeps its height, so that nothing below it moves.
    style.lineHeight = lineHeight;
  }
}
addEventListener('resize', fitTitle);

// On the main page the arrows change the song. Inside a galaxy they change the galaxy.
export function showTitle() {
  const { wide } = page,
    track = openTrack();
  showNames();
  el.title.textContent = wide ? mix.title : track.name;
  el.song.textContent = wide ? '' : mix.title;
  fitTitle();
  el.title.style.setProperty('--ink', look(track).ink);
  for (const [button, step] of [
    [el.prev, -1],
    [el.next, 1],
  ]) {
    const name = (wide ? neighborSong(step) : neighborGalaxy(step))?.name ?? '';
    button.lastChild.textContent = name;
    button.setAttribute(
      'aria-label',
      (step < 0 ? 'Previous ' : 'Next ') + (wide ? 'song: ' : 'galaxy: ') + name,
    );
  }
}

// Opens a galaxy, or with -1 shows all three.
export function focusTrack(index) {
  const wide = index < 0;
  Object.assign(page, { wide, world: Math.max(0, index), drag: null });
  const track = openTrack();
  el.app.classList.toggle('over', wide);
  for (const t of tracks) look(t).box.classList.toggle('chosen', t.index === index);
  el.rootNote.value = track.root;
  el.mode.value = track.scale;
  el.arp.value = track.arp;
  el.octave.value = track.octave;
  el.moves.value = track.eachNote ? 'note' : 'crossing';
  el.voices.replaceChildren(...track.planets.map(p => look(p).button));
  showTitle();
  showKey();
  relayout();
}
el.view.onclick = () => focusTrack(-1);
