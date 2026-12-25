// What moves behind the orbits: the painted galaxy, the stars and the comet.
import { paintGalaxy, paints } from '../art.js';
import { makeSky } from '../sky.js';
import { calm, el } from './dom.js';
import { engine, page, tracks } from './session.js';
import { look } from './looks.js';

export const sky = makeSky(
  el.far,
  el.near,
  tracks.flatMap(track => track.planets.map(planet => ({ planet, color: look(planet).color }))),
  () => calm.matches,
);

// People can hide either while composing. The visualizer always shows both.
export const showsGalaxy = () => page.showing || el.bgGalaxy.checked;
export const showsStars = () => page.showing || el.bgStars.checked;
export function hideBackground() {
  el.galaxy.hidden = !showsGalaxy();
  el.far.hidden = el.near.hidden = !showsStars();
}

// Centers the galaxy for this view on the orbits. Each is painted the first time it is seen.
const painted = {};
export function placeGalaxy({ places, row }) {
  const { wide, showing, world } = page,
    kind = wide ? 'all' : world,
    stage = el.stage.getBoundingClientRect(),
    box = el.app.getBoundingClientRect();
  let { x, y, R } = places[0],
    size = Math.min(R * 3.9, 1300);
  if (wide) {
    x = stage.left - box.left + stage.width / 2;
    y = row || showing ? stage.top - box.top + stage.height / 2 : y * 0.35 + places[1].y * 0.65;
    size = row
      ? Math.min(stage.width * 1.1, stage.height * 1.4)
      : Math.min(stage.width * 1.3, 1100);
  }
  // In a wide window it reaches across the space beside the galaxies.
  if (box.width > 900)
    size = Math.max(size, Math.min(box.width * (wide ? 1.05 : 0.9), box.height * 2.1));
  Object.assign(el.galaxy.style, {
    width: size + 'px',
    height: size + 'px',
    left: x - size / 2 + 'px',
    top: y - size / 2 + 'px',
    opacity: wide ? 0.5 : 0.42,
  });
  el.galaxy.style.setProperty('--core', paints[kind][3]);
  const picture = (painted[kind] ??= paintGalaxy(kind));
  if (el.galaxy.firstChild === picture) return;
  el.galaxy.replaceChildren(picture);
  sky.galaxy(picture);
}
// Paints the other galaxies while nothing is playing, so opening one is instant.
function paintAhead() {
  setTimeout(() => {
    const next = ['all', 0, 1, 2].find(kind => !painted[kind]);
    if (next === undefined) return;
    if (!engine.wanted && !engine.live && !document.hidden) painted[next] = paintGalaxy(next);
    paintAhead();
  }, 1800);
}
paintAhead();

// Keeps the stars above the sliders, except in the visualizer, and off the orbits.
export function placeStars({ W, H, places }) {
  const box = el.app.getBoundingClientRect(),
    stage = el.stage.getBoundingClientRect(),
    { showing } = page;
  sky.resize(
    {
      W,
      H,
      top: showing ? H * 0.05 : Math.max(20, stage.top - box.top - 60),
      bottom: showing ? H * 0.95 : stage.bottom - box.top - 8,
    },
    (x, y) => places.every(q => Math.hypot(q.x - x, q.y - y) > q.R * 1.1),
  );
}
