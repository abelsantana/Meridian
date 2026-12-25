// Moving a planet in time, and back to where it was when the song began.
import { engine } from './session.js';
import { movePlanet } from './editing.js';

const fractions = { 0.25: '¼', 0.5: '½', 0.75: '¾' };
// A drag can stop anywhere, so this is exact at quarter beats and rounded between them.
export function beatsText(beats) {
  const size = Math.abs(beats),
    whole = Math.floor(size),
    part = fractions[size - whole];
  if (part) return (whole || '') + part + (whole ? ' beats' : ' beat');
  const rounded = Math.round(size * 10) / 10;
  return rounded < 0.1 ? 'less than 0.1 beat' : rounded + (rounded > 1 ? ' beats' : ' beat');
}
export const fromBeginning = early => beatsText(early) + (early > 0 ? ' earlier' : ' later');
export const nudge = (p, beats) => movePlanet(p, engine.pos(p) + beats / p.period);
export const restoreTiming = p => nudge(p, -p.early);
