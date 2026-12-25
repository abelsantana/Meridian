// Every change to the music goes through here, so it is heard, shown and remembered.
import { clock, engine, mix } from './session.js';
import { showKey } from './key.js';
import { draw } from './stage.js';
import { remember } from './working.js';

// Call after a change the engine has already been told about.
export function changed() {
  mix.edited = true;
  showKey();
  remember();
  draw();
}
export function edit(change) {
  const result = engine.edit(change);
  changed();
  return result;
}
// The same place on an orbit can be called early or late. This picks the nearer.
const nearer = (beats, period) =>
  Math.abs(beats) > period / 2 ? beats - period * Math.round(beats / period) : beats;
// `natural` is where the planet would be if nobody had touched it. Its distance from there adds
// to `early`: how many beats sooner it plays than when the song began, or later if negative.
export function movePlanet(p, position, natural = engine.pos(p)) {
  const beats = nearer(p.early + (position - natural) * p.period, p.period);
  edit(() => {
    p.early = Math.round(beats * 1e4) / 1e4 + 0;
    p.held = false;
    clock.place(p, position);
    clock.newLoop();
  });
}
