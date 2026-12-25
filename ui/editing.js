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
export function movePlanet(p, position) {
  edit(() => {
    p.held = false;
    clock.place(p, position);
    clock.newLoop();
  });
}
