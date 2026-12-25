// The line of text that explains what just happened.
import { el } from './dom.js';

let sticky = false,
  quiet;
// Fades after a few seconds unless it is kept.
export function say(text, keep = false) {
  clearTimeout(quiet);
  sticky = keep;
  el.status.textContent = text;
  if (text && !keep) quiet = setTimeout(() => say(''), 4500);
}
export function clearKept() {
  if (sticky) say('');
}
