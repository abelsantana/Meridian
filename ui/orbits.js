// Everything on the stage that moves: planets on their orbits, and the dial around them.
import { pitchName, pitchSet, wrap } from '../core.js';
import { arrowFade } from '../movement.js';
import { isPitched } from '../songs.js';
import { BODY, paintShade } from '../art.js';
import { calm } from './dom.js';
import { clock, engine, page } from './session.js';
import { look } from './looks.js';
import { orbitRadius } from './layout.js';
import { glow, SANS, TAU } from './pens.js';

const shade = paintShade();
// How long a note's name stays lit, in ms.
const GLOW = 750;

// Beats since the song began, at a galaxy's own tempo.
const beatsAt = (track, now) => track.beat + ((now - clock.t0) * clock.rate(track)) / 60;

// A planet that is off is faint, and one that the arrangement holds back is dimmed. Changes fade.
function lit(p, own, now) {
  const wanted = engine.playing(p, now) ? 1 : p.on ? 0.5 : 0.29;
  return engine.live ? own.light + (wanted - own.light) * 0.12 : wanted;
}

// Each of these returns whether something is still fading and needs another frame.
export function drawPlanet(g, p, { x: cx, y: cy, R }, now, wall) {
  const own = look(p),
    { color, heard, size, sprite } = own,
    r = orbitRadius(R, p.index),
    turns = engine.whereabouts(p, now),
    angle = turns * TAU - TAU / 4,
    x = (own.x = cx + r * Math.cos(angle)),
    y = (own.y = cy + r * Math.sin(angle));
  g.globalAlpha = own.light = lit(p, own, now);
  g.strokeStyle = '#d5d0ff3d';
  g.lineWidth = 1;
  g.beginPath();
  g.arc(cx, cy, r, 0, TAU);
  g.stroke();
  g.save();
  g.translate(cx, cy);
  g.rotate(angle);
  g.drawImage(sprite.canvas, sprite.left, sprite.top, sprite.w, sprite.h);
  g.restore();
  g.drawImage(own.body, x - (size * BODY) / 2, y - (size * BODY) / 2, size * BODY, size * BODY);
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.drawImage(shade, -size, -size, 2 * size, 2 * size);
  g.restore();
  // Arrows above or below a planet show the octave its pattern just played.
  const fade = arrowFade(turns);
  if (heard && fade && isPitched(p)) {
    const up = heard > 0 ? -1 : 1,
      wing = Math.max(3.4, size * 0.62);
    g.fillStyle = color;
    g.globalAlpha = fade * own.light;
    for (let i = 0; i < Math.abs(heard); i++) {
      const base = y + up * (size + 3 + i * (wing + 2.5));
      g.beginPath();
      g.moveTo(x - wing, base);
      g.lineTo(x + wing, base);
      g.lineTo(x, base + up * wing * 1.25);
      g.fill();
    }
  }
  // A light on the meridian and a ring around the planet when it plays.
  const flash = 1 - (wall - own.flash) * 0.0018;
  if (flash > 0) {
    g.globalAlpha = flash;
    glow(g, cx, cy - r, Math.min(35, R * 0.23) * (page.showing ? 1.5 : 1), color);
    if (!calm.matches) {
      g.strokeStyle = color;
      g.beginPath();
      g.arc(x, y, size + (1 - flash) * (page.showing ? R * 0.3 : 28), 0, TAU);
      g.stroke();
    }
  }
  g.globalAlpha = 1;
  return flash > 0;
}

// Notes a hit on the dial.
export function mark(p, time) {
  const { marks } = look(p.track),
    beat = beatsAt(p.track, time);
  marks.push({ at: wrap(beat, 4) / 4, beat, color: look(p).color });
  if (marks.length > 60) marks.shift();
}
// Lights the names of the notes that a planet just played.
export function light(p, pitches, wall) {
  const { color } = look(p);
  look(p.track).lit.push(...pitches.map(pitch => ({ n: wrap(pitch, 12), color, wall })));
}

// The dial. A light goes around once a bar at the galaxy's own tempo, and every note leaves a
// dash where it fell. An open galaxy also names its notes in the circle of fifths, home at
// the top.
export function drawDial(g, place, now, wall) {
  const { track, x, y, R, tuned } = place,
    own = look(track),
    thin = Math.max(1.3, R * 0.011),
    beat = beatsAt(track, now),
    moving = engine.live ? 1 : engine.slowing;
  const arc = (from, to) => {
    g.beginPath();
    g.arc(x, y, R * 1.045, from, to);
    g.stroke();
  };
  if (moving) {
    // A soft trail with no hard edge at either end.
    const head = (wrap(beat, 4) / 4) * TAU - TAU / 4;
    g.strokeStyle = own.ink;
    g.lineWidth = thin;
    for (let i = 0; i < 28; i++) {
      g.globalAlpha = 0.34 * moving * Math.min(1, (i + 1) / 4) * (1 - i / 28) ** 1.6;
      arc(head - (i + 1) * 0.045, head - i * 0.045);
    }
  }
  // Each note leaves a thin dash that fades over a bar and a half, so the rhythm's shape stays.
  own.marks = own.marks.filter(m => beat - m.beat < 6 && beat - m.beat > -1);
  for (const m of own.marks) {
    const age = Math.max(0, beat - m.beat),
      fresh = Math.exp(-age * 3),
      angle = m.at * TAU - TAU / 4,
      half = 0.022 + 0.02 * fresh;
    g.strokeStyle = m.color;
    g.globalAlpha = (1 - age / 6) ** 1.4 * (0.34 + 0.3 * fresh);
    g.lineWidth = thin * (1.5 + fresh);
    arc(angle - half, angle + half);
  }
  own.lit = tuned ? own.lit.filter(n => wall - n.wall < GLOW) : [];
  if (tuned) drawNames(g, place, wall);
  g.globalAlpha = 1;
  return own.lit.length > 0;
}

function drawNames(g, { track, x, y, R }, wall) {
  const { ink, lit } = look(track),
    scale = pitchSet(track),
    size = Math.max(11, Math.min(19, R * 0.085)),
    far = R * 1.14 + (R < 130 ? 3 : 0);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let i = 0; i < 12; i++) {
    const n = (track.root + i * 7) % 12,
      angle = (i / 12) * TAU - TAU / 4,
      u = x + far * Math.cos(angle),
      v = y + far * Math.sin(angle),
      note = lit.findLast(k => k.n === n && k.wall <= wall),
      fresh = note ? 1 - (wall - note.wall) / GLOW : 0,
      // Outside the scale, in the scale, or home. Playing now is brightest.
      inside = scale.includes(n),
      rest = !inside ? 0.17 : i ? 0.72 : 0.95;
    if (fresh) {
      g.globalAlpha = fresh * 0.6;
      glow(g, u, v, size * 1.4, note.color);
    }
    g.globalAlpha = rest + (0.95 - rest) * fresh;
    g.font = '600 ' + (size * (1 + 0.15 * fresh)).toFixed(1) + 'px ' + SANS;
    g.fillStyle = fresh > 0.15 ? '#fff' : inside ? ink : '#c4c0dc';
    g.fillText(pitchName(n, track), u, v);
  }
  g.textBaseline = 'alphabetic';
}
