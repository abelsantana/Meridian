// Everything on the stage that stays still, painted once for each layout: the small stars, the
// glass discs with their dials and suns, and a picture of every planet with its trail.
import { seeded } from '../core.js';
import { planetSizes } from '../art.js';
import { page } from './session.js';
import { look } from './looks.js';
import { orbitRadius } from './layout.js';
import { dot, glow, SANS, TAU } from './pens.js';

export function paintBackdrop(g, layout, scale, withStars) {
  if (withStars) paintStars(g, layout);
  g.globalAlpha = 1;
  for (const place of layout.places) {
    const { track, x, y, R } = place;
    paintDisc(g, place);
    if (page.wide && !page.showing) paintName(g, layout, place, scale);
    paintDial(g, place);
    const { sun } = look(track);
    glow(g, x, y, R * 0.51, sun[1] + '55');
    glow(g, x, y, R * 0.25, sun[1] + 'ba');
    for (const p of track.planets) paintSprite(p, R, scale);
    const light = g.createRadialGradient(x, y, 0, x, y, R * 0.103);
    light.addColorStop(0, '#fffdf4');
    light.addColorStop(0.7, sun[0]);
    light.addColorStop(1, sun[1]);
    dot(g, x, y, R * 0.103, light);
  }
}

function paintStars(g, { W, H, area }) {
  const random = seeded(22);
  for (let i = 0; i < (W * H) / 520; i++) {
    const x = random() * W,
      y = random() * H,
      r = random() ** 5 * 1.15 + 0.25,
      // Stars fade out behind the controls so text stays clear.
      dim = !page.showing && y > area.y + area.h - 20 && W < 900 ? 0.25 : 1;
    g.globalAlpha = (random() * 0.7 + 0.15) * dim;
    dot(g, x, y, r, '#d5eaff');
    if (r > 1.34 && dim === 1) glow(g, x, y, 7, '#84bbff66');
  }
}

// A tinted glass disc keeps the orbits clear of the galaxy behind them.
function paintDisc(g, { track, x, y, R }) {
  const { sky } = look(track),
    glass = g.createRadialGradient(x, y, R * 0.1, x, y, R * 1.08);
  glow(g, x, y, R * 1.4, sky + '3d');
  glass.addColorStop(0, sky + '59');
  glass.addColorStop(0.75, '#0d0c2459');
  glass.addColorStop(1, sky + '33');
  dot(g, x, y, R * 1.08, '#07071a80');
  dot(g, x, y, R * 1.08, glass);
}

function paintName(g, { W, H, row }, { track, x, y, R }, scale) {
  const big = row && W > 700,
    edge = y + R * 1.08,
    { ink } = look(track);
  g.textAlign = 'center';
  g.shadowColor = '#050816';
  g.shadowBlur = 12 * scale;
  g.font = '500 ' + (big ? 17 : Math.min(14, Math.max(10, W / 36))) + 'px ' + SANS;
  // A soft shade behind the name.
  g.save();
  g.translate(x, edge + (big ? 21 : 12));
  g.scale(3.2, 1);
  g.shadowBlur = 0;
  glow(g, 0, 0, big ? 30 : 17, '#07071ad9');
  g.restore();
  g.fillStyle = ink;
  // Hair spaces letter it, and drawing it twice deepens its shadow.
  const name = [...track.name.toUpperCase()].join('\u200A');
  for (let i = 0; i < 2; i++) g.fillText(name, x, edge + (big ? 26 : 16));
  if (big && H > 600) {
    g.font = '500 13px ' + SANS;
    g.fillStyle = '#b9b8d6';
    g.fillText(track.role, x, edge + 46);
  }
  g.shadowBlur = 0;
}

// The meridian, and a rim that is one bar: four beats, each in four steps.
function paintDial(g, { x, y, R }) {
  g.save();
  g.translate(x, y);
  g.strokeStyle = '#ffda94b0';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(0, -R * 1.075);
  g.stroke();
  for (let i = 0; i < 16; i++) {
    const beat = i % 4 === 0;
    g.fillStyle = beat ? '#efeaff73' : '#cfc8ff33';
    g.fillRect(-0.6, -R * 1.076, 1.2, beat ? Math.max(5, R * 0.05) : Math.max(2.5, R * 0.022));
    g.rotate(TAU / 16);
  }
  g.translate(0, -R * 1.076);
  g.rotate(TAU / 8);
  g.fillStyle = '#ffdc98';
  g.fillRect(-3, -3, 6, 6);
  g.restore();
}

// A planet's glow and trail, painted once at angle zero and then only turned.
const SWEEP = 1.224,
  STEPS = 48;
function paintSprite(p, R, scale) {
  const own = look(p),
    r = orbitRadius(R, p.index),
    size = (own.size = Math.max(page.wide ? 2.8 : 5, R * planetSizes[p.index])),
    pad = size * 3 + 2,
    left = r * Math.cos(SWEEP) - pad,
    top = -r * Math.sin(SWEEP) - pad,
    canvas = document.createElement('canvas');
  canvas.width = Math.ceil((r + pad - left) * scale);
  canvas.height = Math.ceil((pad - top) * scale);
  const g = canvas.getContext('2d'),
    span = SWEEP / STEPS;
  g.setTransform(scale, 0, 0, scale, -left * scale, -top * scale);
  g.lineWidth = 2;
  g.strokeStyle = own.color;
  for (let i = 0; i < STEPS; i++) {
    g.globalAlpha = (1 - i / STEPS) * 0.78;
    g.beginPath();
    g.arc(0, 0, r, -(i + 1) * span, -i * span + 0.002);
    g.stroke();
  }
  g.globalAlpha = 1;
  glow(g, r, 0, size * 3, own.color + '56');
  own.sprite = { canvas, left, top, w: canvas.width / scale, h: canvas.height / scale };
}
