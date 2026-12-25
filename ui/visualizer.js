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
    dot.onclick = () =>
      turn(() => {
        if (i === viewNow()) revealBar();
        else return { to: i, step: Math.sign(i - viewNow()) };
      });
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

// Keeps the screen on while music plays in the visualizer, where the browser allows it.
let awake = null;
export async function keepAwake() {
  const wanted = () => page.showing && engine.live && !document.hidden;
  try {
    if (wanted() && !awake) {
      const lock = (awake = await navigator.wakeLock.request('screen'));
      lock.onrelease = () => {
        if (awake === lock) awake = null;
      };
      if (!wanted()) lock.release();
    } else if (!wanted() && awake) {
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
// Turns run one after another, so quick swipes are never lost. While another is waiting, or a
// finger is down, the one under way skips to its end.
let queue = Promise.resolve(),
  waiting = 0,
  turning = false,
  rushed = false;
export function finishTurn() {
  if (!turning) return;
  rushed = true;
  for (const slide of slides) for (const animation of slide.getAnimations()) animation.finish();
}
// `choose` picks the next view once the turns before it are done, and may pick none.
function turn(choose) {
  waiting++;
  finishTurn();
  queue = queue.then(() => {
    waiting--;
    const chosen = choose();
    return chosen && turnView(chosen);
  });
}
export const swing = (step, from) => turn(() => ({ to: (viewNow() + step + 4) % 4, step, from }));
export const zoomTo = place => turn(() => ({ to: place.track.index + 1, at: place }));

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
async function turnView({ to, step = 0, from = 0, at = null }) {
  if (!page.showing) return;
  const show = () => {
    focusTrack(to - 1);
    revealBar();
    settleView();
  };
  if (calm.matches) return show();
  turning = true;
  const play = (frames, duration, easing) => {
    const animations = slides.map(slide =>
      slide.animate(frames, { duration, easing, fill: 'both' }),
    );
    if (rushed || waiting) for (const animation of animations) animation.finish();
    return Promise.all(animations.map(animation => animation.finished));
  };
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
    turning = rushed = false;
  }
}
