// How each galaxy and planet looks: its colors, its controls and what was last drawn for it.
// `look(track)` and `look(planet)` find the record.
import { noteName } from '../core.js';
import { drumLabels } from '../songs.js';
import { paintPlanet } from '../art.js';
import { make } from './dom.js';
import { tracks } from './session.js';

const colors = [
  {
    ink: '#ffd27e',
    sky: '#c98a4a',
    sun: ['#ffcf7a', '#ff9d2e'],
    planets: ['#e6b48c', '#74d2c6', '#ff8c6c', '#ffd98c', '#b99cf2', '#8dbbf7'],
  },
  {
    ink: '#f58bff',
    sky: '#a44fd0',
    sun: ['#ff9df8', '#d94df0'],
    planets: ['#e8a9c6', '#82b9f7', '#ff86b0', '#f8c8a4', '#c98cff', '#9db0ff'],
  },
  {
    ink: '#6ff2ea',
    sky: '#2aa5b8',
    sun: ['#9dfaf6', '#28c3e0'],
    planets: ['#c8d8a6', '#6cefdc', '#ff9c90', '#f4e4a0', '#a9a6ff', '#7dcfff'],
  },
];
const looks = new Map();
export const look = item => looks.get(item);
for (const track of tracks) {
  const { planets, ...own } = colors[track.index];
  // `marks` are the dashes on the dial, and `lit` the note names that are glowing.
  looks.set(track, { ...own, marks: [], lit: [] });
  for (const p of track.planets) {
    const color = planets[p.index],
      body = paintPlanet(p.index, color);
    // `flash` is when it last played, and `heard` the octave step its pattern gave that note.
    looks.set(p, { color, body, icon: body.toDataURL(), flash: -1e9, light: 1, heard: 0 });
  }
}

export const portrait = p => make('img', { src: look(p).icon, alt: '', className: 'planet' });

// Arrows count octave steps, up or down.
const arrows = n => (n > 0 ? '▴' : '▾').repeat(Math.abs(n));
export function showPlanet(p) {
  const { button, heard } = look(p),
    label = drumLabels[p.voice] ?? noteName(p.n + 12 * heard, p.track) + arrows(heard);
  button.lastChild.textContent = label;
  button.title = 'Toggle ' + label;
  button.setAttribute('aria-pressed', p.on);
}
