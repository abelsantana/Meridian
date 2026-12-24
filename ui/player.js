// Play and pause, on the page and on the lock screen, and what happens when audio stops.
import { el, icon } from './dom.js';
import { engine, page } from './session.js';
import { clearKept, say } from './status.js';
import { draw } from './stage.js';
import { remember, rememberNow } from './working.js';
import { skipSong } from './browse.js';
import { revealBar } from './visualizer.js';

const PLAY = icon('M6 3l15 9-15 9z'),
  PAUSE = icon('M6 4h4v16H6zM14 4h4v16h-4z');
function showButton(picture, label) {
  el.play.innerHTML = picture;
  el.play.setAttribute('aria-label', label);
}
let interrupted;
// The engine calls this whenever playback starts, stops or is interrupted.
export function showState(state = engine.status) {
  const wanted = state !== 'paused',
    waiting = state === 'waiting';
  clearTimeout(interrupted);
  el.play.classList.remove('wait');
  showButton(wanted ? PAUSE : PLAY, wanted ? 'Pause' : 'Play');
  // Starting takes a moment, so only a longer wait is an interruption.
  if (waiting)
    interrupted = setTimeout(() => {
      el.play.classList.add('wait');
      showButton(PLAY, 'Resume');
      say('Audio was interrupted. Tap play to resume.', true);
    }, 500);
  else clearKept();
  el.showPlay.innerHTML = el.play.innerHTML;
  el.showPlay.setAttribute('aria-label', wanted && !waiting ? 'Pause' : 'Play');
  if (page.showing) revealBar(!wanted || waiting);
  if (navigator.mediaSession) navigator.mediaSession.playbackState = wanted ? 'playing' : 'paused';
  if (!wanted) remember();
  draw();
}
engine.onstate = showState;
el.play.onclick = () => (engine.status === 'playing' ? engine.stop() : engine.start());

const lockScreen = {
  play: () => engine.start(),
  pause: () => engine.stop(),
  stop: () => engine.stop(),
  previoustrack: () => skipSong(-1),
  nexttrack: () => skipSong(1),
};
for (const action in lockScreen)
  try {
    navigator.mediaSession.setActionHandler(action, lockScreen[action]);
  } catch {}

document.addEventListener('visibilitychange', () => {
  engine.note(document.hidden ? 'page hidden' : 'page visible');
  if (document.hidden) rememberNow();
  else if (engine.wanted && engine.broken) engine.nudge();
  else if (engine.wanted && !engine.live) {
    engine.wake();
    engine.sync();
  }
  engine.pace();
  draw();
});
