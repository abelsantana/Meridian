// Draws the stage. A frame is asked for only while something is moving.
import { instruments } from '../songs.js';
import { el } from './dom.js';
import { memory, KEYS } from './storage.js';
import { clock, engine, openTrack, page } from './session.js';
import { look, showPlanet } from './looks.js';
import { layout } from './layout.js';
import { paintBackdrop } from './backdrop.js';
import { drawDial, drawPlanet, mark } from './orbits.js';
import { countdown } from './readouts.js';
import { showNames } from './names.js';
import {
  hideBackground,
  placeGalaxy,
  placeStars,
  showsGalaxy,
  showsStars,
  sky,
} from './background.js';

const KICK = instruments.indexOf('Kick');
export const canvas = el.sky,
  backdrop = el.backdrop;
const g = canvas.getContext('2d');

// `layout` is null until the first frame.
export const stage = { layout: null };
let stale = true,
  frame = 0,
  drawnAt = 0;

export function draw() {
  if (frame || document.hidden) return;
  frame = requestAnimationFrame(wall => {
    frame = 0;
    // Battery saver skips every other frame. The music keeps its own time.
    if (el.saver.checked && !stale && wall - drawnAt < 28) return draw();
    if (stale) refit();
    const { area, places } = stage.layout,
      now = glide(wall),
      since = Math.min(100, wall - (drawnAt || wall));
    drawnAt = wall;
    while (engine.hits[0]?.t <= now) played(engine.hits.shift(), wall);
    let fading = false;
    g.clearRect(area.x, area.y, area.w, area.h);
    for (const place of places) {
      fading = drawDial(g, place, now, wall) || fading;
      for (const p of place.track.planets) fading = drawPlanet(g, p, place, now, wall) || fading;
    }
    if (showsStars() || showsGalaxy())
      sky.frame(clock.total + ((now - clock.t0) * clock.bpm) / 60, since);
    countdown(now);
    if (engine.live || fading || engine.slowing) draw();
    else drawnAt = 0;
  });
}
// Call when the size or the view has changed.
export function relayout() {
  stale = true;
  draw();
}
new ResizeObserver(relayout).observe(el.stage);
addEventListener('resize', relayout);

// Lights a planet for a moment.
export function flash(p) {
  look(p).flash = performance.now();
  draw();
}

function refit() {
  stale = false;
  if (page.showing) showNames();
  const { W, H, area, places } = (stage.layout = layout()),
    scale = Math.min(devicePixelRatio, 2);
  if (page.showing && page.wide) el.showBrand.style.setProperty('--beside', places[1].y + 'px');
  backdrop.width = Math.max(1, W * scale);
  backdrop.height = Math.max(1, H * scale);
  canvas.width = Math.max(1, area.w * scale);
  canvas.height = Math.max(1, area.h * scale);
  Object.assign(canvas.style, {
    left: area.x + 'px',
    top: area.y + 'px',
    width: area.w + 'px',
    height: area.h + 'px',
  });
  const still = backdrop.getContext('2d');
  still.setTransform(scale, 0, 0, scale, 0, 0);
  g.setTransform(scale, 0, 0, scale, -area.x * scale, -area.y * scale);
  placeGalaxy(stage.layout);
  paintBackdrop(still, stage.layout, scale, showsStars());
  if (showsStars()) placeStars(stage.layout);
}

// Phones report audio time in coarse steps. Glide between them so motion stays even.
let seen = null;
function glide(wall) {
  const now = engine.now();
  if (!engine.live || !seen || wall - seen.wall > 250) {
    seen = engine.live ? { now, wall } : null;
    return now;
  }
  const next = seen.now + (wall - seen.wall) / 1000,
    off = now - next;
  seen = { now: Math.abs(off) > 0.25 ? now : next + off * 0.04, wall };
  return seen.now;
}

// Shows a note at the moment it is heard.
function played({ p, shift, t }, wall) {
  const own = look(p),
    heard = shift / 12,
    named = stage.layout.places.some(place => place.track === p.track && place.tuned);
  own.flash = wall;
  mark(p, t, shift, wall, named);
  if (!page.wide && !page.showing && p.track === openTrack()) shine(own);
  if (showsStars() || showsGalaxy()) sky.hit(p, p.voice === KICK);
  if (heard !== own.heard) {
    own.heard = heard;
    showPlanet(p);
  }
}
// The button of the planet that is playing lights up with it.
function shine({ button, color }) {
  button.firstChild.animate(
    [
      { filter: 'brightness(1.7) drop-shadow(0 0 5px ' + color + ')', transform: 'scale(1.14)' },
      { filter: 'brightness(1)', transform: 'none' },
    ],
    { duration: 520, easing: 'ease-out' },
  );
}

el.saver.checked = memory.get(KEYS.saver) === 'on';
el.saver.onchange = () => memory.set(KEYS.saver, el.saver.checked ? 'on' : 'off');

// What shows behind the galaxies while composing.
export function dressSky() {
  hideBackground();
  relayout();
}
for (const [box, key] of [
  [el.bgGalaxy, KEYS.sky + '.galaxy'],
  [el.bgStars, KEYS.sky + '.stars'],
]) {
  // Someone who had turned the whole sky off keeps it off.
  box.checked = (memory.get(key) ?? memory.get(KEYS.sky)) !== 'off';
  box.onchange = () => {
    memory.set(key, box.checked ? 'on' : 'off');
    dressSky();
  };
}
