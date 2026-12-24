// Moving through songs and galaxies with the arrows, swipes and the lock screen.
import { preset } from '../songs.js';
import { el, icon } from './dom.js';
import { mix, page } from './session.js';
import { neighborSong } from './songlist.js';
import { say } from './status.js';
import { focusTrack, neighborGalaxy } from './focus.js';
import { change } from './arrangement.js';

// The lock screen's own buttons always change the song, even inside a galaxy.
export function skipSong(step) {
  const next = neighborSong(step);
  if (!next) return;
  const { song, origin } = next.open();
  change(song, origin);
  say(next.number + ' of ' + next.count);
}
const browse = step => (page.wide ? skipSong(step) : focusTrack(neighborGalaxy(step).index));

el.prev.innerHTML = icon('M15 6l-6 6 6 6') + '<span></span>';
el.next.innerHTML = icon('M9 6l6 6-6 6') + '<span></span>';
el.reset.innerHTML = icon('M4 10a8 8 0 1 1 1 7M4 4v6h6');
el.prev.onclick = () => browse(-1);
el.next.onclick = () => browse(1);
el.reset.onclick = () => {
  const { start } = mix;
  change(typeof start === 'number' ? preset(start) : start.song, start);
};

// Swiping the title works like the arrows. The click that ends a swipe is not a tap.
const titleBar = document.querySelector('.title>div');
let from = null,
  swiped = false;
export const titleSwiped = () => swiped;
titleBar.onpointerdown = e => (from = e.clientX);
titleBar.onpointerup = e => {
  const moved = e.clientX - from;
  if (from !== null && Math.abs(moved) > 40) {
    swiped = true;
    setTimeout(() => (swiped = false));
    browse(moved < 0 ? 1 : -1);
  }
  from = null;
};
titleBar.onpointercancel = () => (from = null);
