// The visualizer: a full screen without the editor. Its views are a carousel: all galaxies
// together, then each one, and around again.
import { calm, el, icon, make } from './dom.js';
import { memory, KEYS } from './storage.js';
import { engine, page, tracks } from './session.js';
import { look } from './looks.js';
import { viewNow } from './names.js';
import { backdrop, canvas, dressSky } from './stage.js';
import { focusTrack } from './focus.js';
import { skipSong } from './browse.js';

// ---- Controls -----------------------------------------------------------
let barTimer;
export function hideBar() {
  clearTimeout(barTimer);
  el.app.classList.remove('bar');
}
// Shows the controls, and fades them after a few seconds while music is playing.
export function revealBar(stay = engine.status !== 'playing') {
  clearTimeout(barTimer);
  el.app.classList.add('bar');
  if (!stay) barTimer = setTimeout(hideBar, 4500);
}
export const barShown = () => el.app.classList.contains('bar');

el.views.append(
  ...['All galaxies', ...tracks.map(track => track.name)].map((name, i) => {
    const dot = make('button', { ariaLabel: 'View ' + name });
    dot.style.setProperty('--ink', i ? look(tracks[i - 1]).ink : '#e6e1fa');
    dot.onclick = async () => {
      await finishTurn();
      const step = Math.sign(i - viewNow());
      if (step) turnView(i, { step });
      else revealBar();
    };
    return dot;
  }),
);
el.songPrev.innerHTML = icon('M19 5v14L9 12zM6 5v14');
el.songNext.innerHTML = icon('M5 5v14l10-7zM18 5v14');
el.songPrev.onclick = () => {
  skipSong(-1);
  revealBar();
};
el.songNext.onclick = () => {
  skipSong(1);
  revealBar();
};
el.showPlay.onclick = () => el.play.click();
el.showVolume.addEventListener('input', () => revealBar());

function pinNames(on) {
  el.pin.checked = on;
  el.app.classList.toggle('pinned', on);
}
pinNames(memory.get(KEYS.names) === 'on');
el.pin.onchange = () => {
  memory.set(KEYS.names, el.pin.checked ? 'on' : 'off');
  pinNames(el.pin.checked);
  revealBar();
};

// ---- Opening and closing --------------------------------------------------
function setShow(on) {
  if (on === page.showing) return;
  page.showing = on;
  el.app.classList.toggle('show', on);
  if (on) {
    document.documentElement.requestFullscreen?.().catch(() => {});
    revealBar();
    // Moves the keyboard here without leaving a ring around the button.
    el.showPlay.focus({ preventScroll: true });
    el.showPlay.blur();
  } else {
    hideBar();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    focusTrack(-1);
    el.show.focus({ preventScroll: true });
  }
  keepAwake();
  dressSky();
}
el.show.onclick = () => setShow(true);
el.showExit.onclick = () => setShow(false);
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement) setShow(false);
});
addEventListener('keydown', e => {
  if (!page.showing) return;
  const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (e.key === 'Escape') setShow(false);
  else if (step && e.target.type !== 'range') swing(step);
  else revealBar();
});
addEventListener('mousemove', () => {
  if (page.showing && matchMedia('(hover:hover)').matches) revealBar();
});

// Keeps the screen on while watching, where the browser allows it.
let awake = null;
async function keepAwake() {
  try {
    if (page.showing && !document.hidden && !awake) {
      const lock = (awake = await navigator.wakeLock.request('screen'));
      lock.onrelease = () => {
        if (awake === lock) awake = null;
      };
      if (!page.showing) lock.release();
    } else if (!page.showing && awake) {
      awake.release();
      awake = null;
    }
  } catch {
    awake = null;
  }
}
document.addEventListener('visibilitychange', keepAwake);

// ---- Turning between views --------------------------------------------------
const slides = [backdrop, canvas];
let turning = null;
// Lets the picture follow a finger, with the names a little behind.
export function dragView(dx) {
  if (calm.matches) return;
  for (const slide of slides) slide.style.translate = dx + 'px 0';
  el.showInfo.style.translate = dx * 0.4 + 'px 0';
}
export function settleView() {
  for (const element of [...slides, el.showInfo]) element.style.translate = '';
}
// Moves the picture out, changes the view behind it, and brings the new one in. `step` is the
// way it turns, `from` where a finger left it, and `at` the galaxy to zoom into instead.
export async function turnView(to, { step = 0, from = 0, at = null } = {}) {
  if (!page.showing) return;
  const show = () => {
    focusTrack(to - 1);
    revealBar();
    settleView();
  };
  if (calm.matches) return show();
  let done;
  turning = new Promise(resolve => (done = resolve));
  const play = (frames, duration, easing) =>
    Promise.all(
      slides.map(slide => slide.animate(frames, { duration, easing, fill: 'both' }).finished),
    );
  const zoomIn = [
      { scale: 1, opacity: 1 },
      { scale: 1.7, opacity: 0 },
    ],
    slideOut = [
      { translate: from + 'px 0', opacity: 1 - Math.min(0.6, Math.abs(from) / innerWidth) },
      { translate: -step * innerWidth * 0.55 + 'px 0', opacity: 0 },
    ],
    arrive = [
      { scale: 0.8, opacity: 0 },
      { scale: 1, opacity: 1 },
    ],
    slideIn = [
      { translate: step * innerWidth * 0.5 + 'px 0', opacity: 0 },
      { translate: '0 0', opacity: 1 },
    ];
  try {
    if (at) {
      for (const slide of slides)
        slide.style.transformOrigin =
          at.x - slide.offsetLeft + 'px ' + (at.y - slide.offsetTop) + 'px';
      await play(zoomIn, 190, 'ease-in');
    } else await play(slideOut, 150, 'ease-in');
    show();
    // Wait until the new view has been drawn.
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    for (const slide of slides) slide.style.transformOrigin = '';
    await play(at || !step ? arrive : slideIn, 300, 'cubic-bezier(.2,.8,.3,1)');
  } catch {
  } finally {
    for (const slide of slides) {
      for (const animation of slide.getAnimations()) animation.cancel();
      slide.style.translate = '';
    }
    turning = null;
    done();
  }
}
export async function swing(step, from) {
  await finishTurn();
  return turnView((viewNow() + step + 4) % 4, { step, from });
}
// A new touch finishes the last turn at once, so quick swipes are never lost.
export async function finishTurn() {
  while (turning) {
    for (const slide of slides) for (const animation of slide.getAnimations()) animation.finish();
    await Promise.race([turning, new Promise(resolve => setTimeout(resolve, 16))]);
  }
}
