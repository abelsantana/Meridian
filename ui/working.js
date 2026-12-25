// Keeps the open mix between visits, saved or not.
import { el } from './dom.js';
import { memory, KEYS } from './storage.js';
import { capture, mix } from './session.js';
import { say } from './status.js';

let saving,
  warned = false;
export function remember() {
  clearTimeout(saving);
  saving = setTimeout(rememberNow, 800);
}
export function rememberNow() {
  clearTimeout(saving);
  const { start, previous, edited } = mix,
    working = { v: 2, song: capture(), start, previous, edited, volume: +el.volume.value },
    kept = memory.set(KEYS.working, JSON.stringify(working));
  if (kept) warned = false;
  // Say so once, and only when there are changes to lose and someone is there to read it.
  else if (edited && !warned && !document.hidden) {
    warned = true;
    say('Your changes can’t be kept in this browser. Open Songs to back up this mix.');
  }
}
addEventListener('pagehide', rememberNow);
