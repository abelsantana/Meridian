// The one source of geometry for the backdrop, the orbits and touch.
import { isPitched } from '../songs.js';
import { el } from './dom.js';
import { openTrack, page, tracks } from './session.js';

export const hasNotes = track => track.planets.some(isPitched);
export const orbitRadius = (R, index) => R * (0.25 + 0.15 * index);

// Returns the page's size, the area the planets need, and a place for every visible galaxy:
// its center and R, the radius that its orbits and dial are measured from.
export function layout() {
  const box = el.app.getBoundingClientRect(),
    stage = el.stage.getBoundingClientRect(),
    room = {
      W: box.width,
      H: box.height,
      x: stage.left - box.left,
      y: stage.top - box.top,
      w: stage.width,
      h: stage.height,
    },
    { W, H, w, h } = room;
  const { places, row } = !page.wide
    ? oneGalaxy(room)
    : page.showing && h > w * 1.25
      ? zigzag(room)
      : threeGalaxies(room);
  return { W, H, area: areaOf(places, room), places, row };
}

// The part of the stage that the planets, their glow and the note names can reach. Only this is
// repainted while they move, which matters most in a wide window.
function areaOf(places, { W, H, x, y, w, h }) {
  const PAD = 26,
    far = places[0].R * 1.4,
    xs = places.map(place => place.x),
    ys = places.map(place => place.y),
    left = Math.max(0, x - PAD, Math.min(...xs) - far),
    top = Math.max(0, y - PAD, Math.min(...ys) - far);
  return {
    x: left,
    y: top,
    w: Math.min(W, x + w + PAD, Math.max(...xs) + far) - left,
    h: Math.min(H, y + h + PAD, Math.max(...ys) + far) - top,
  };
}

function oneGalaxy({ W, x, y, w, h }) {
  const track = openTrack(),
    // A galaxy with pitched planets leaves room for its note names.
    tuned = hasNotes(track),
    low = tuned ? 0 : 3,
    half = Math.min(Math.min(W - 6, w + 14) / 2, h / 2 - low);
  // The visualizer leaves its lower corner free for the names.
  const top = page.showing && h > w * 1.25 ? half + Math.max(4, (h - 2 * half - 180) / 2) : h / 2;
  return {
    places: [
      {
        track,
        tuned,
        x: x + w / 2,
        y: y + low + top,
        R: Math.max(20, half / (tuned ? 1.2 : 1.09)),
      },
    ],
  };
}

function zigzag({ x, y, w, h }) {
  const at = [
      [0.36, 0.18],
      [0.64, 0.5],
      [0.36, 0.82],
    ],
    R = Math.min(w * 0.33, h * 0.165);
  return {
    places: tracks.map((track, i) => ({ track, x: x + w * at[i][0], y: y + h * at[i][1], R })),
  };
}

// As big as they fit, side by side or one above two. D and E are radii to the edge of the glass.
function threeGalaxies({ W, H, x, y, w, h }) {
  const span = Math.min(W - 8, w + 12),
    middle = x + w / 2,
    name = page.showing ? 0 : W > 700 ? (H > 600 ? 54 : 34) : 22,
    halfName = W > 700 ? 70 : 44,
    D = Math.max(16, Math.min((span - 8) / 6, (h - 6 - name) / 2));
  for (let E = (span - 3) / 4; E > D; E -= 0.5) {
    const out = Math.min(span / 2 - E, E * 1.4),
      under = E * E - (out - halfName) ** 2;
    // Far enough down to clear the top disc and its name.
    const drop = Math.max(
        Math.sqrt(Math.max(0, (2 * E + 3) ** 2 - out * out)),
        name && under > 0 ? E + name - 2 + Math.sqrt(under) : 0,
      ),
      spare = h - 6 - 2 * E - drop - name;
    if (spare < 0) continue;
    const top = y + 6 + E + spare / 2,
      across = [0, -out, out];
    return {
      places: tracks.map((track, i) => ({
        track,
        x: middle + across[i],
        y: i ? top + drop : top,
        R: E / 1.08,
      })),
    };
  }
  const step = Math.min(span / 3, D * 2.2),
    line = y + (h - 2 * D - 6 - name) / 2 + D + 6;
  return {
    row: true,
    places: tracks.map((track, i) => ({ track, x: middle + (i - 1) * step, y: line, R: D / 1.08 })),
  };
}
