// Touch and mouse on the stage. While composing, a tap opens a galaxy or plays a planet, and a
// drag moves a planet. In the visualizer a swipe turns the carousel, a tap on a galaxy opens
// it, and a tap anywhere else shows or hides the controls.
import { frac } from '../core.js';
import { el } from './dom.js';
import { clock, engine, openPlanets, page } from './session.js';
import { look } from './looks.js';
import { backdrop, canvas, draw, flash, stage } from './stage.js';
import { movePlanet } from './editing.js';
import { focusTrack } from './focus.js';
import { TAU } from './pens.js';
import {
  barShown,
  dragView,
  finishTurn,
  hideBar,
  revealBar,
  settleView,
  swing,
  zoomTo,
} from './visualizer.js';

function pointOf(e) {
  const box = el.app.getBoundingClientRect();
  return [e.clientX - box.left, e.clientY - box.top];
}
// The planet under a point, with room for a fingertip.
function planetAt(x, y) {
  if (page.wide) return null;
  let best = null,
    least = Infinity;
  for (const p of openPlanets()) {
    const own = look(p),
      far = Math.hypot(x - own.x, y - own.y);
    if (far < Math.max(23, own.size + 7) && far < least) [best, least] = [p, far];
  }
  return best;
}
// Where a point is around the open galaxy, in turns.
function turnAt(x, y) {
  const [center] = stage.layout.places;
  return Math.atan2(y - center.y, x - center.x) / TAU;
}

// The touch in progress: `press` while composing, and `swipe` in the visualizer.
let press = null,
  swipe = null;

// Only a touch that lands on a planet stops the page from scrolling.
canvas.addEventListener(
  'touchstart',
  e => {
    if (page.showing || e.touches.length !== 1 || !stage.layout) return;
    if (planetAt(...pointOf(e.touches[0]))) e.preventDefault();
  },
  { passive: false },
);
canvas.onpointerdown = e => {
  if (press || e.button || page.showing || !stage.layout) return;
  const [x, y] = pointOf(e),
    p = planetAt(x, y);
  press = { id: e.pointerId, x, y, p };
  if (!p) return;
  canvas.setPointerCapture(e.pointerId);
  engine.preview(p);
  flash(p);
};
canvas.onpointermove = e => {
  if (page.showing) canvas.style.cursor = '';
  else if (!press) {
    const over = page.wide ? 'pointer' : planetAt(...pointOf(e)) ? 'grab' : 'default';
    canvas.style.cursor = over;
  } else if (e.pointerId === press.id) dragPlanet(e);
};
function dragPlanet(e) {
  const [x, y] = pointOf(e),
    { p } = press,
    slack = e.pointerType === 'mouse' ? 5 : 8;
  if (Math.hypot(x - press.x, y - press.y) >= slack) press.moved = true;
  if (!p || !press.moved) return;
  if (!page.drag) {
    // Hold the planet where it is now, and keep the finger's distance from it.
    page.drag = p;
    press.offset = engine.whereabouts(p, engine.shown()) - turnAt(x, y);
    canvas.style.cursor = 'grabbing';
    engine.edit(() => (p.held = true));
    // It would have gone on from here by itself.
    press.from = { pos: p.pos, now: engine.now() };
  }
  p.pos = p.done + frac(turnAt(x, y) + press.offset);
  draw();
}

canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = endPress;
function endPress(e) {
  if (press?.id !== e.pointerId) return;
  const { p, moved, from, x, y } = press;
  press = null;
  canvas.style.cursor = 'default';
  if (page.drag) {
    // Placed where it is seen, which the engine reached a moment ago if the speakers are late.
    const late = engine.now() - engine.shown();
    movePlanet(
      p,
      p.pos + late * clock.speed(p),
      from.pos + (engine.now() - from.now) * clock.speed(p),
    );
    page.drag = null;
  } else if (page.wide && !moved && !p && e.type === 'pointerup') {
    const far = place => Math.hypot(place.x - x, place.y - y),
      nearest = stage.layout.places.reduce((a, b) => (far(b) < far(a) ? b : a));
    if (far(nearest) < nearest.R * 1.12 + 22) focusTrack(nearest.track.index);
  }
}

// The whole screen listens for swipes, because the picture itself moves away during a turn.
el.app.addEventListener('pointerdown', e => {
  if (!page.showing || swipe || e.button || !stage.layout) return;
  if (![canvas, backdrop, el.app].includes(e.target)) return;
  finishTurn();
  swipe = { id: e.pointerId, x: e.clientX, y: e.clientY };
  el.app.setPointerCapture(e.pointerId);
});
el.app.addEventListener('pointermove', e => {
  if (swipe?.id !== e.pointerId) return;
  const dx = e.clientX - swipe.x;
  if (Math.abs(dx) > 8) dragView(dx);
});
for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'])
  el.app.addEventListener(end, endSwipe);
function endSwipe(e) {
  if (swipe?.id !== e.pointerId) return;
  const { x, y } = swipe,
    dx = e.clientX - x,
    dy = e.clientY - y,
    lifted = e.type === 'pointerup';
  swipe = null;
  if (!page.showing) return;
  if (lifted && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
    swing(dx < 0 ? 1 : -1, dx);
    return;
  }
  settleView();
  if (!lifted || Math.hypot(dx, dy) > 12) return;
  const [u, v] = pointOf(e),
    hit = page.wide && stage.layout.places.find(q => Math.hypot(q.x - u, q.y - v) < q.R * 1.08);
  if (hit) zoomTo(hit);
  else if (e.pointerType !== 'mouse' && barShown() && engine.status === 'playing') hideBar();
  else revealBar();
}
