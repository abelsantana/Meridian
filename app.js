// Interface: controls, drawing, saving and platform integration.
import * as core from './core.js';
import * as book from './songs.js';
import { Engine } from './audio.js';
import { paintGalaxy, paints, paintPlanet, paintShade, planetSizes, BODY } from './art.js';
import { makeSky } from './sky.js';
import { scene, piece } from './words.js';
const { scales, noteName, pitchName, keyName, compareNotes, pitchSet, arpeggio, chancePatterns } =
    core,
  { instruments, drumLabels, isDrum, lowVoices } = book;
const el = new Proxy({}, { get: (_, id) => document.getElementById(id) }),
  tau = 2 * Math.PI;
const make = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  for (const k in props)
    if (k.startsWith('aria')) e.setAttribute(k.replace(/([A-Z])/, '-$1').toLowerCase(), props[k]);
  e.append(...kids);
  return e;
};
const portrait = p => make('img', { src: p.icon, alt: '', className: 'planet' });
const icon = d => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>';
const fill = e => e.style.setProperty('--at', ((e.value - e.min) / (e.max - e.min)) * 100 + '%');
document.addEventListener('input', e => {
  if (e.target.type === 'range') fill(e.target);
});
const memory = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, v);
      return true;
    } catch {
      return false;
    }
  },
};
const installed = navigator.standalone || matchMedia('(display-mode:standalone)').matches;
document.documentElement.classList.toggle('installed', !!installed);
const WORKING = 'meridian.v3.working',
  MAIN = 'meridian.v3.main',
  ROUTE = 'meridian.v3.route';

const galaxies = [
  {
    name: 'Milky Way',
    role: 'Melody',
    ink: '#ffd27e',
    sky: '#c98a4a',
    sun: ['#ffcf7a', '#ff9d2e'],
    palette: ['#e6b48c', '#74d2c6', '#ff8c6c', '#ffd98c', '#b99cf2', '#8dbbf7'],
  },
  {
    name: 'Andromeda',
    role: 'Bass & harmony',
    ink: '#f58bff',
    sky: '#a44fd0',
    sun: ['#ff9df8', '#d94df0'],
    palette: ['#e8a9c6', '#82b9f7', '#ff86b0', '#f8c8a4', '#c98cff', '#9db0ff'],
  },
  {
    name: 'Whirlpool',
    role: 'Percussion',
    ink: '#6ff2ea',
    sky: '#2aa5b8',
    sun: ['#9dfaf6', '#28c3e0'],
    palette: ['#c8d8a6', '#6cefdc', '#ff9c90', '#f4e4a0', '#a9a6ff', '#7dcfff'],
  },
];
const tracks = galaxies.map((g, i) => {
  const tr = { ...g, i, mute: false, level: book.LEVELS[i] };
  tr.ps = g.palette.map((color, j) => {
    const body = paintPlanet(j, color);
    return { tr, j, color, body, icon: body.toDataURL(), flash: -1e9 };
  });
  tr.marks = [];
  tr.rung = [];
  return tr;
});
const engine = new Engine(tracks, { onstate: showState }),
  clock = engine.clock,
  library = new book.Library({
    getItem: k => localStorage.getItem(k),
    setItem: (k, v) => localStorage.setItem(k, v),
  });
engine.element = memory.get(ROUTE) === 'element';
let title = '',
  tale = '',
  home = { root: 2, scale: 'Major' },
  drift = 0,
  start = 0,
  previous = null,
  edited = false;
let showing = false,
  wide = true,
  world = 0,
  drag = null,
  matched = true;
const track = () => tracks[world],
  planets = () => track().ps;

// ---- Arrangements -------------------------------------------------------
function capture(name = title) {
  const t = engine.now();
  return {
    v: book.VERSION,
    title: name,
    ...(tale !== name && { tale }),
    bpm: clock.bpm,
    home: { ...home },
    drift,
    beat: core.wrap(clock.total + ((t - clock.t0) * clock.bpm) / 60, 48),
    parts: tracks.map(tr => ({
      num: tr.num,
      den: tr.den,
      root: tr.root,
      scale: tr.scale,
      arp: tr.arp,
      octave: tr.octave,
      mute: tr.mute,
      level: tr.level,
      beat: core.wrap(tr.beat + ((t - clock.t0) * clock.rate(tr)) / 60, 4),
      notes: tr.ps.map(p => ({
        n: p.n,
        voice: p.voice,
        period: p.period,
        phase: core.frac(clock.at(p, t)),
        on: p.on,
        chance: p.chance,
        level: p.level,
        moved: p.moved,
      })),
    })),
  };
}
// Presets, saved songs, generated songs and the working mix all load here.
function load(song, origin) {
  drag = null;
  start = origin;
  edited = false;
  engine.replace(() => {
    title = song.title;
    tale = song.tale ?? title;
    home = { ...song.home };
    drift = song.drift;
    clock.bpm = song.bpm;
    clock.total = song.beat;
    tracks.forEach((tr, i) => {
      const { notes, ...settings } = song.parts[i];
      Object.assign(tr, settings, { register: null });
      tr.ps.forEach((p, j) => Object.assign(p, notes[j], { heard: 0 }));
    });
  });
  for (const tr of tracks) {
    tr.slider.value = tr.level * 100;
    fill(tr.slider);
    showMute(tr);
    tr.ps.forEach(showPlanet);
  }
  matched = tracks.every(core.ratioOf);
  for (const tr of tracks) tr.marks = [];
  describe();
  showRates();
  focusTrack(wide ? -1 : world);
  remember();
}
// Keeps one step back. Browsing untouched presets does not push out an edited mix.
function change(song, origin, unsaved = false) {
  if (edited || !previous) previous = { song: capture(), start };
  load(song, origin);
  edited = unsaved;
}
// ---- Main page songs ----------------------------------------------------
// The arrows move through built-in songs that are switched on, then starred saved songs.
// Each has a key, and `near()` is the key of the song that is open or was open last.
const builtIn = Array.from({ length: book.PRESETS }, (_, i) => i);
function presetsOn() {
  try {
    const on = JSON.parse(memory.get(MAIN));
    if (Array.isArray(on)) return builtIn.filter(i => on.includes(i));
  } catch {}
  return builtIn;
}
function mainSongs() {
  let saved = [];
  try {
    saved = library
      .list()
      .filter(s => s.song && s.raw.main)
      .sort((a, b) => a.raw.main - b.raw.main);
  } catch {}
  return [
    ...presetsOn().map(i => ({ key: 'p' + i, open: () => change(book.preset(i), i) })),
    ...saved.map(({ song }) => ({
      key: 's:' + song.title,
      open: () => change(song, origin(song)),
    })),
  ];
}
const near = () => (typeof start === 'number' ? 'p' + start : start.near);
const origin = song => ({ song, near: 's:' + song.title });
// On the main page the arrows and swipes change the song. Inside a galaxy they change the galaxy.
function neighbor(step) {
  if (!wide) {
    const i = (world + step + 3) % 3;
    return { name: tracks[i].name, go: () => focusTrack(i) };
  }
  const list = mainSongs(),
    n = list.length;
  if (!n) return null;
  const at = list.findIndex(s => s.key === near()),
    to = at < 0 ? (step > 0 ? 0 : n - 1) : (at + step + n) % n,
    key = list[to].key;
  return {
    name: key[0] === 'p' ? book.titles[key.slice(1)] : key.slice(2),
    go: () => {
      list[to].open();
      say(to + 1 + ' of ' + n);
    },
  };
}
const browse = step => neighbor(step)?.go();
function showTitle() {
  nameView();
  el.title.textContent = wide ? title : track().name;
  el.song.textContent = wide ? '' : title;
  el.title.style.setProperty('--ink', track().ink);
  for (const [b, step] of [
    [el.prev, -1],
    [el.next, 1],
  ]) {
    const name = neighbor(step)?.name ?? '';
    b.lastChild.textContent = name;
    b.setAttribute(
      'aria-label',
      (step < 0 ? 'Previous ' : 'Next ') + (wide ? 'song: ' : 'galaxy: ') + name,
    );
  }
}
// The lock screen's own buttons always change the song.
function skip(step) {
  const inside = !wide;
  wide = true;
  const to = neighbor(step);
  wide = !inside;
  to?.go();
}
el.prev.onclick = () => browse(-1);
el.next.onclick = () => browse(1);
el.reset.onclick = () => change(typeof start === 'number' ? book.preset(start) : start.song, start);
// Swiping the title works like the arrows.
let swipe = null;
const titleBar = document.querySelector('.title>div');
titleBar.onpointerdown = e => {
  swipe = e.clientX;
};
titleBar.onpointerup = e => {
  const d = e.clientX - swipe;
  if (swipe !== null && Math.abs(d) > 40) {
    titleBar.swiped = true;
    setTimeout(() => {
      titleBar.swiped = false;
    });
    browse(d < 0 ? 1 : -1);
  }
  swipe = null;
};
titleBar.onpointercancel = () => {
  swipe = null;
};

let saving;
function remember() {
  clearTimeout(saving);
  saving = setTimeout(rememberNow, 800);
}
let warned = false;
function rememberNow() {
  clearTimeout(saving);
  const kept = memory.set(
    WORKING,
    JSON.stringify({ v: 1, song: capture(), start, previous, edited, volume: +el.volume.value }),
  );
  if (kept) warned = false;
  // Say so once, and only when there are changes to lose and someone is there to read it.
  else if (edited && !warned && !document.hidden) {
    warned = true;
    say('Your changes can’t be kept in this browser. Open Songs to back up this mix.');
  }
}
function recall() {
  const safeStart = s =>
    Number.isInteger(s) && s >= 0 && s < book.PRESETS
      ? s
      : { song: book.readSong(s.song).song, near: typeof s.near === 'string' ? s.near : 'p0' };
  try {
    const w = JSON.parse(memory.get(WORKING));
    if (w?.v !== 1) return false;
    const { song } = book.readSong(w.song);
    let from = 0;
    try {
      from = safeStart(w.start);
    } catch {}
    try {
      if (w.previous)
        previous = {
          song: book.readSong(w.previous.song).song,
          start: safeStart(w.previous.start),
        };
    } catch {}
    if (w.volume >= 0 && w.volume <= 100) {
      el.volume.value = w.volume;
      fill(el.volume);
      engine.setVolume(w.volume / 100);
    }
    load(song, from);
    edited = !!w.edited;
    return true;
  } catch {
    return false;
  }
}
// Call after any musical edit.
function changed() {
  edited = true;
  harmony();
  remember();
  draw();
}
function edit(fn) {
  const r = engine.edit(fn);
  changed();
  return r;
}

// ---- Transport ----------------------------------------------------------
let shown;
function showState(state = engine.status) {
  const playing = state !== 'paused',
    waiting = state === 'waiting';
  clearTimeout(shown);
  el.play.classList.remove('wait');
  el.play.innerHTML = icon(playing ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M6 3l15 9-15 9z');
  el.play.setAttribute('aria-label', playing ? 'Pause' : 'Play');
  if (waiting)
    shown = setTimeout(() => {
      el.play.classList.add('wait');
      el.play.innerHTML = icon('M6 3l15 9-15 9z');
      el.play.setAttribute('aria-label', 'Resume');
      say('Audio was interrupted. Tap play to resume.', true);
    }, 500);
  else if (sticky) say('');
  el.showPlay.innerHTML = el.play.innerHTML;
  el.showPlay.setAttribute('aria-label', playing && !waiting ? 'Pause' : 'Play');
  if (showing) revealBar(!playing || waiting);
  if (navigator.mediaSession) navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
  if (!playing) remember();
  draw();
}
el.play.onclick = () => {
  engine.status === 'playing' ? engine.stop() : engine.start();
};
function describe() {
  if (navigator.mediaSession && window.MediaMetadata)
    navigator.mediaSession.metadata = new MediaMetadata({
      title,
      artist: 'Meridian',
      artwork: [{ src: 'icons/512.png', sizes: '512x512', type: 'image/png' }],
    });
}
for (const [action, fn] of [
  ['play', () => engine.start()],
  ['pause', () => engine.stop()],
  ['stop', () => engine.stop()],
  ['previoustrack', () => skip(-1)],
  ['nexttrack', () => skip(1)],
])
  try {
    navigator.mediaSession.setActionHandler(action, fn);
  } catch {}
document.addEventListener('visibilitychange', () => {
  engine.note(document.hidden ? 'page hidden' : 'page visible');
  if (document.hidden) rememberNow();
  else if (engine.wanted && !engine.live && !engine.broken) {
    engine.wake();
    engine.sync();
  }
  engine.pace();
  draw();
});
addEventListener('pagehide', rememberNow);
let sticky = false,
  quiet;
function say(text, keep = false) {
  clearTimeout(quiet);
  sticky = keep;
  el.status.textContent = text;
  if (text && !keep) quiet = setTimeout(() => say(''), 4500);
}

function stepper(tr) {
  const name = tr?.name ?? 'Ensemble',
    readout = make('output', { ariaLabel: name + ' BPM' });
  const turn = delta => {
    const locked = tr && matched,
      stuck = edit(() => (locked ? clock.match(tr, delta) : clock.step(tr, delta)));
    showRates();
    if (!stuck) return !locked;
    const limit = delta > 0 ? 'fastest' : 'slowest';
    say(
      tr
        ? name + ' is at its ' + limit + ' tempo.'
        : stuck.length
          ? stuck
              .map(x => x.name + ' is already at ' + (delta > 0 ? 320 : 10) + ' BPM')
              .join(', ') +
            ', so the ensemble can’t go ' +
            (delta > 0 ? 'faster.' : 'slower.')
          : 'The ensemble is at its ' + limit + ' tempo.',
    );
  };
  const button = delta => {
    const b = make('button', {
      textContent: delta < 0 ? '−' : '+',
      ariaLabel: (delta < 0 ? 'Decrease ' : 'Increase ') + name + ' BPM',
    });
    let wait,
      repeat,
      held = false;
    const stop = () => {
      clearTimeout(wait);
      clearInterval(repeat);
    };
    b.onpointerdown = e => {
      if (e.button) return;
      stop();
      held = false;
      b.setPointerCapture(e.pointerId);
      wait = setTimeout(() => {
        held = true;
        if (turn(delta)) repeat = setInterval(() => turn(delta) || stop(), 95);
      }, 400);
    };
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = b.onblur = stop;
    b.onclick = e => {
      if (!held || !e.detail) turn(delta);
      held = false;
    };
    return b;
  };
  (tr ?? clock).readout = readout;
  const div = make(
    'div',
    { className: 'steps', ariaLabel: name + ' tempo' },
    button(-1),
    readout,
    button(1),
  );
  div.setAttribute('role', 'group');
  return div;
}
function showRates() {
  showMatch();
  clock.readout.textContent = clock.bpm;
  for (const tr of tracks) {
    tr.readout.textContent = Math.round(clock.rate(tr) * 10) / 10;
    tr.readout.dataset.unit = (matched && core.ratioOf(tr)?.[2]) || 'BPM';
    tr.readout.title = clock.rate(tr).toFixed(3) + ' BPM';
  }
}
const showMatch = () => {
  el.match.setAttribute('aria-pressed', matched);
  el.match.textContent = 'Beat Lock ' + (matched ? 'on' : 'off');
};
el.match.onclick = () => {
  matched = !matched;
  if (matched) edit(() => clock.matchAll());
  showRates();
  say(matched ? 'Beat Lock on. The galaxies are aligned.' : 'Beat Lock off. − and + change 1 BPM.');
};
let counted;
function countdown(t) {
  const s = Math.ceil(clock.remaining(t));
  if (s === counted) return;
  counted = s;
  const pad = v => String(v).padStart(2, '0');
  el.loop.textContent =
    (s >= 86400 ? Math.floor(s / 86400) + 'd ' : '') +
    (s >= 3600 ? pad(Math.floor(s / 3600) % 24) + ':' : '') +
    pad(Math.floor(s / 60) % 60) +
    ':' +
    pad(s % 60);
  const label = (clock.cycle * 60) / clock.bpm >= 3600 ? 'Realigns in' : 'Loop in';
  if (el.loopLabel.textContent !== label) el.loopLabel.textContent = label;
}

// ---- Galaxies and planets ----------------------------------------------
const showMute = tr => {
  tr.speaker.innerHTML = icon(
    'M3 9h4l5-5v16l-5-5H3Z ' + (tr.mute ? 'M16 9l6 6m0-6-6 6' : 'M16 8q4 4 0 8 M19 5q7 7 0 14'),
  );
  tr.speaker.setAttribute('aria-pressed', tr.mute);
  tr.speaker.setAttribute('aria-label', (tr.mute ? 'Unmute ' : 'Mute ') + tr.name);
  engine.setLevel(tr);
};
// `moved` counts octave steps since the song began. `heard` is the octave step that the
// pattern gave the last note, shown until the planet's next one.
const arrows = n => (n > 0 ? '▴' : '▾').repeat(Math.abs(n));
const showPlanet = p => {
  const label = drumLabels[p.voice] ?? noteName(p.n + 12 * p.heard, p.tr) + arrows(p.heard);
  p.b.lastChild.textContent = label;
  p.b.title = 'Toggle ' + label;
  p.b.setAttribute('aria-pressed', p.on);
};
for (const tr of tracks) {
  tr.box = make('div', { className: 'track' });
  tr.box.style.setProperty('--ink', tr.ink);
  tr.tab = make('button', { textContent: tr.name, onclick: () => focusTrack(tr.i) });
  tr.slider = make('input', { type: 'range', min: 0, max: 100, ariaLabel: tr.name + ' volume' });
  tr.slider.oninput = () => {
    const level = tr.slider.value / 100,
      wake = !tr.level !== !level;
    if (wake)
      edit(() => {
        tr.level = level;
      });
    else {
      tr.level = level;
      changed();
    }
    engine.setLevel(tr);
  };
  tr.speaker = make('button', {
    onclick: () => {
      edit(() => {
        tr.mute = !tr.mute;
      });
      showMute(tr);
    },
  });
  tr.box.append(tr.tab, stepper(tr), tr.slider, tr.speaker);
  el.rack.append(tr.box);
  for (const p of tr.ps) {
    p.b = make(
      'button',
      {
        onclick: () => {
          edit(() => {
            p.on = !p.on;
          });
          showPlanet(p);
        },
      },
      portrait(p),
      '–',
    );
  }
}
el.ensemble.append(stepper(null));
const sameVolume = () => {
  el.showVolume.value = el.volume.value;
  fill(el.showVolume);
};
el.volume.oninput = () => {
  engine.setVolume(el.volume.value / 100);
  sameVolume();
  remember();
};
function focusTrack(i) {
  wide = i < 0;
  world = Math.max(0, i);
  drag = null;
  const tr = track();
  el.app.classList.toggle('over', wide);
  tracks.forEach(t => t.box.classList.toggle('chosen', t.i === i));
  el.rootNote.value = tr.root;
  el.mode.value = tr.scale;
  el.arp.value = tr.arp;
  el.octave.value = tr.octave;
  el.view.replaceChildren(wide ? 'Edit Milky Way' : 'Galaxies');
  el.view.setAttribute('aria-label', wide ? 'Edit Milky Way' : 'All galaxies');
  el.voices.replaceChildren(...tr.ps.map(p => p.b));
  showTitle();
  harmony();
  relayout();
}
el.view.onclick = () => focusTrack(wide ? 0 : -1);

// ---- Visualizer ----------------------------------------------------------
let barTimer,
  awake = null;
const hideBar = () => {
  clearTimeout(barTimer);
  el.app.classList.remove('bar');
};
// Shows the controls, and fades them after a few seconds while music is playing.
function revealBar(stay = engine.status !== 'playing') {
  clearTimeout(barTimer);
  el.app.classList.add('bar');
  if (!stay) barTimer = setTimeout(hideBar, 4500);
}
// Keeps the screen on while watching, where the browser allows it.
async function keepAwake() {
  try {
    if (showing && !document.hidden && !awake) {
      const lock = (awake = await navigator.wakeLock.request('screen'));
      lock.onrelease = () => {
        if (awake === lock) awake = null;
      };
      if (!showing) lock.release();
    } else if (!showing && awake) {
      awake.release();
      awake = null;
    }
  } catch {
    awake = null;
  }
}
function setShow(on) {
  if (on === showing) return;
  showing = on;
  el.app.classList.toggle('show', on);
  if (on) {
    document.documentElement.requestFullscreen?.().catch(() => {});
    revealBar();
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
// Views are a carousel: all together, then each galaxy, and around again.
let turning = null;
const slides = () => [back, cv];
// Moves the picture out, changes the view behind it, and brings the new one in.
async function turnView(to, { step = 0, from = 0, at = null } = {}) {
  if (!showing) return;
  const show = () => {
      focusTrack(to - 1);
      revealBar();
    },
    away = e => {
      e.style.translate = '';
    },
    W = innerWidth;
  if (still.matches) {
    slides().forEach(away);
    el.showInfo.style.translate = '';
    return show();
  }
  let done;
  turning = new Promise(ok => {
    done = ok;
  });
  const play = (frames, duration, easing) =>
    Promise.all(slides().map(e => e.animate(frames, { duration, easing, fill: 'both' }).finished));
  try {
    if (at) {
      for (const e of slides())
        e.style.transformOrigin = at.x - e.offsetLeft + 'px ' + (at.y - e.offsetTop) + 'px';
      await play(
        [
          { scale: 1, opacity: 1 },
          { scale: 1.7, opacity: 0 },
        ],
        190,
        'ease-in',
      );
    } else
      await play(
        [
          { translate: from + 'px 0', opacity: 1 - Math.min(0.6, Math.abs(from) / W) },
          { translate: -step * W * 0.55 + 'px 0', opacity: 0 },
        ],
        150,
        'ease-in',
      );
    show();
    slides().forEach(away);
    el.showInfo.style.translate = '';
    await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)));
    for (const e of slides()) e.style.transformOrigin = '';
    await play(
      at || !step
        ? [
            { scale: 0.8, opacity: 0 },
            { scale: 1, opacity: 1 },
          ]
        : [
            { translate: step * W * 0.5 + 'px 0', opacity: 0 },
            { translate: '0 0', opacity: 1 },
          ],
      300,
      'cubic-bezier(.2,.8,.3,1)',
    );
  } catch {
  } finally {
    for (const e of slides()) {
      for (const x of e.getAnimations()) x.cancel();
      away(e);
    }
    turning = null;
    done();
  }
}
const viewNow = () => (wide ? 0 : world + 1),
  swing = async (step, from) => {
    await hurry();
    return turnView((viewNow() + step + 4) % 4, { step, from });
  };
// A new touch finishes the last turn at once, so quick swipes are never lost.
async function hurry() {
  while (turning) {
    for (const e of slides()) for (const x of e.getAnimations()) x.finish();
    await Promise.race([turning, new Promise(ok => setTimeout(ok, 16))]);
  }
}
const dots = ['All galaxies', ...tracks.map(tr => tr.name)].map((name, i) => {
  const b = make('button', {
    ariaLabel: 'View ' + name,
    onclick: () => {
      hurry().then(() => {
        const step = Math.sign(i - viewNow());
        step ? turnView(i, { step }) : revealBar();
      });
    },
  });
  b.style.setProperty('--ink', i ? tracks[i - 1].ink : '#e6e1fa');
  return b;
});
// What a galaxy is playing now, which can differ from the part it started with.
function partOf(tr) {
  const tuned = tr.ps.filter(p => !isDrum(p.voice));
  if (!tuned.length) return 'Rhythm & percussion';
  return tr.i < 2
    ? tr.role
    : tuned.reduce((n, p) => n + p.n, 0) / tuned.length < 56
      ? 'Bass & harmony'
      : 'Melody';
}
// The names in the visualizer's corner, as large as fits there.
function nameView() {
  el.showSong.textContent = wide ? '' : title;
  el.showName.textContent = wide ? title : track().name;
  el.showPart.textContent = wide ? '' : partOf(track());
  el.showInfo.style.setProperty('--ink', wide ? '#ffdc9e' : track().ink);
  dots.forEach((b, i) => b.setAttribute('aria-pressed', i === viewNow()));
  if (!showing) return;
  let size = 38;
  do el.showName.style.fontSize = size + 'px';
  while (el.showName.scrollWidth > el.showName.clientWidth + 1 && --size > 14);
}
const PIN = 'meridian.v3.names';
function pinNames(on) {
  el.pin.checked = on;
  el.app.classList.toggle('pinned', on);
}
el.pin.onchange = () => {
  memory.set(PIN, el.pin.checked ? 'on' : 'off');
  pinNames(el.pin.checked);
  revealBar();
};
el.show.onclick = () => setShow(true);
el.showExit.onclick = () => setShow(false);
el.showPlay.onclick = () => el.play.click();
el.views.append(...dots);
el.songPrev.onclick = () => {
  skip(-1);
  revealBar();
};
el.songNext.onclick = () => {
  skip(1);
  revealBar();
};
el.showVolume.oninput = () => {
  el.volume.value = el.showVolume.value;
  fill(el.volume);
  el.volume.oninput();
  revealBar();
};
addEventListener('keydown', e => {
  if (!showing) return;
  const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (e.key === 'Escape') setShow(false);
  else if (step && e.target.type !== 'range') swing(step);
  else revealBar();
});
addEventListener('mousemove', () => {
  if (showing && matchMedia('(hover:hover)').matches) revealBar();
});
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement) setShow(false);
});
document.addEventListener('visibilitychange', keepAwake);

// ---- Notes and sounds ---------------------------------------------------
const roots = Array.from({ length: 12 }, (_, i) => {
  const s = pitchName(i),
    f = pitchName(i, { root: 5, scale: 'Major' });
  return s === f ? s : s + ' / ' + f;
});
roots.forEach((n, i) => el.rootNote.add(new Option(n, i)));
for (const n in scales) el.mode.add(new Option(n, n));
core.octaves.forEach(([name], i) => el.octave.add(new Option(name, i)));
const groups = [
  ['Piano & melody', [11, 25, 12, 6, 26, 1, 13, 0, 14, 4]],
  ['Strings, winds & pads', [15, 16, 17, 2, 3]],
  ['Bass · sounds an octave lower', lowVoices],
  ['Drums & percussion', [7, 8, 9, 10, 20, 21, 22, 23, 24]],
];
const sets = [
    [26, 6, 13, 1, 11, 25],
    [9, 7, 8, 20, 22, 10],
  ],
  setButtons = [...el.sets.children];
const soundMenu = label =>
  make(
    'select',
    { ariaLabel: label + ' sound' },
    ...groups.map(([label, ids]) =>
      make('optgroup', { label }, ...ids.map(id => new Option(instruments[id], id))),
    ),
  );
function setVoices(ids, sample) {
  const tr = track(),
    inScale = p => pitchSet(tr).includes(p.n % 12);
  let stray = false;
  edit(() =>
    tr.ps.forEach((p, j) => {
      const id = ids[j] ?? p.voice;
      if (isDrum(p.voice) && !isDrum(id) && !inScale(p)) stray = true;
      p.voice = id;
    }),
  );
  tr.ps.forEach(showPlanet);
  buildPlanets();
  el.planetTip.textContent = stray
    ? 'A drum changed to a pitched sound kept its old note, which is outside this scale. You may want to retune it.'
    : '';
  engine.preview(sample);
  draw();
}
setButtons.forEach((b, i) => (b.onclick = () => setVoices(sets[i], planets()[0])));
function setScale(random) {
  const tr = track(),
    pitched = tr.ps.filter(p => !isDrum(p.voice)),
    used = (pitched.length ? pitched : tr.ps).map(p => p.n),
    mark = tr.ps.map(p => p.n).join();
  // Repeated rolls keep aiming at the register the galaxy had before the first one.
  const center =
    tr.register?.mark === mark ? tr.register.center : used.reduce((a, b) => a + b) / used.length;
  const notes = core.scaleNotes(tr, center, random);
  edit(() => {
    tr.ps.forEach((p, i) => {
      p.n = notes[i];
      p.moved = 0;
    });
    followKey();
  });
  tr.register = { center, mark: notes.join() };
  tr.ps.forEach(showPlanet);
  buildRows();
  engine.preview(tr.ps[2]);
  draw();
}
el.scaleBtn.onclick = () => setScale();
el.roll.onclick = () => setScale(Math.random);
for (const [id, field] of [
  ['rootNote', 'root'],
  ['mode', 'scale'],
  ['arp', 'arp'],
  ['octave', 'octave'],
])
  el[id].onchange = () => {
    const v = el[id].value;
    if (id === 'octave')
      planets().forEach(p => {
        p.heard = 0;
      });
    edit(() => {
      track()[field] = field === 'root' || field === 'octave' ? +v : v;
    });
    planets().forEach(showPlanet);
    buildRows();
  };
// Moves notes by whole octaves. All of them move, or none do.
function moveOctave(ps, by) {
  const notes = ps.filter(p => !isDrum(p.voice)),
    stuck = notes.find(p => p.n + by < core.LOW || p.n + by > core.HIGH);
  if (!notes.length) return 'Drums have no octave to change.';
  if (stuck)
    return (
      'Planet ' +
      (stuck.j + 1) +
      ' is already in the ' +
      (by > 0 ? 'highest' : 'lowest') +
      ' octave.'
    );
  edit(() =>
    notes.forEach(p => {
      p.n += by;
      p.moved += by / 12;
    }),
  );
  notes.forEach(showPlanet);
  engine.preview(notes[0]);
  flash(notes[0]);
  return '';
}
for (const [id, by] of [
  ['octDown', -12],
  ['octUp', 12],
])
  el[id].onclick = () => {
    el.rowTip.textContent = moveOctave(planets(), by);
    buildRows();
  };
// Returns notes to the octave they had when the song began.
function restoreOctave(ps) {
  const back = ps.filter(
    p =>
      p.moved &&
      !isDrum(p.voice) &&
      p.n - 12 * p.moved >= core.LOW &&
      p.n - 12 * p.moved <= core.HIGH,
  );
  if (!back.length) return;
  edit(() =>
    back.forEach(p => {
      p.n -= 12 * p.moved;
      p.moved = 0;
    }),
  );
  back.forEach(showPlanet);
  engine.preview(back[0]);
  flash(back[0]);
}
const fromStart = n =>
  !n
    ? 'as the song began'
    : Math.abs(n) +
      ' octave' +
      (Math.abs(n) > 1 ? 's' : '') +
      (n > 0 ? ' above' : ' below') +
      ' the start';
el.octHome.onclick = () => {
  restoreOctave(planets());
  buildRows();
};
function showOctave() {
  const ps = planets().filter(p => !isDrum(p.voice)),
    same = ps.every(p => p.moved === ps[0].moved);
  el.octNow.textContent = !ps.length
    ? 'Drums have no octave.'
    : (same ? 'Notes are ' + fromStart(ps[0].moved) : 'Mixed: some notes have moved') + '.';
  el.octHome.hidden = !ps.some(p => p.moved);
}
function buildRows() {
  showOctave();
  const tr = track();
  el.rows.replaceChildren(
    ...tr.ps.map((p, i) => {
      const label = 'Planet ' + (i + 1),
        listen = make(
          'button',
          {
            ariaLabel: 'Preview ' + label,
            onclick: () => {
              engine.preview(p);
              flash(p);
            },
          },
          portrait(p),
        ),
        drum = isDrum(p.voice);
      const pitch = make('select', { ariaLabel: label + ' note' });
      for (let n = core.LOW; n <= core.HIGH; n++)
        pitch.add(new Option(noteName(n, tr) + (drum ? ' · ' + drumLabels[p.voice] : ''), n));
      pitch.value = p.n;
      pitch.onchange = () => {
        edit(() => {
          p.n = +pitch.value;
          p.moved = 0;
        });
        showPlanet(p);
        showOctave();
        engine.preview(p);
      };
      return make('div', {}, listen, pitch);
    }),
  );
}
el.mix.onclick = () => {
  el.mixTitle.textContent = track().name + ' · ' + track().role;
  el.rowTip.textContent = '';
  buildRows();
  harmony();
  el.mixer.showModal();
};

// ---- Planets page --------------------------------------------------------
const chanceButtons = [...el.chanceDialog.querySelectorAll('nav button')];
function buildPlanets() {
  const tr = track(),
    ps = tr.ps,
    presets = [Array(6).fill(100), ...chancePatterns[world]];
  el.chanceTitle.textContent = tr.name + ' · ' + tr.role;
  const all = soundMenu('All planets'),
    mixed = new Option('Mixed', -1);
  mixed.disabled = true;
  all.add(mixed);
  all.value = ps.every(p => p.voice === ps[0].voice) ? ps[0].voice : -1;
  all.onchange = () => setVoices(Array(6).fill(+all.value), ps[2]);
  el.allSounds.replaceChildren(make('span', { textContent: 'All planets' }), all);
  setButtons.forEach((b, i) =>
    b.setAttribute(
      'aria-pressed',
      ps.every((p, j) => p.voice === sets[i][j]),
    ),
  );
  const rows = ps.map((p, i) => {
    const name = instruments[p.voice],
      who = 'Planet ' + (i + 1) + ' ' + name;
    const listen = make(
      'button',
      {
        ariaLabel: 'Preview ' + who,
        onclick: () => {
          engine.preview(p);
          flash(p);
        },
      },
      portrait(p),
    );
    const voice = soundMenu('Planet ' + (i + 1));
    voice.value = p.voice;
    voice.style.color = p.color;
    voice.onchange = () => {
      const ids = [];
      ids[i] = +voice.value;
      setVoices(ids, p);
      el.chanceRows.children[i].querySelector('select').focus();
    };
    const line = (label, max, get, set) => {
      const slider = make('input', {
          type: 'range',
          min: 0,
          max,
          ariaLabel: who + ' ' + label.toLowerCase(),
          oninput: () => {
            set(+slider.value);
            refresh();
          },
        }),
        value = make('output');
      slider.style.setProperty('--ink', p.color);
      return {
        show() {
          slider.value = get();
          fill(slider);
          value.textContent = get() + '%';
          slider.setAttribute('aria-valuetext', value.textContent);
        },
        parts: [make('span', { textContent: label }), slider, value],
      };
    };
    const lines = [
      line(
        'Volume',
        150,
        () => Math.round(p.level * 100),
        v => {
          if (!v !== !p.level) edit(() => engine.setPlanet(p, v / 100));
          else {
            engine.setPlanet(p, v / 100);
            changed();
          }
        },
      ),
      line(
        'Hit chance',
        100,
        () => p.chance,
        v =>
          edit(() => {
            p.chance = v;
          }),
      ),
    ];
    const pair = (label, middle, ...buttons) =>
      make(
        'div',
        { className: 'line oct' },
        make('span', { textContent: label }),
        buttons[0],
        middle,
        buttons[1],
      );
    const nudge = (way, by) =>
      make('button', {
        textContent: way,
        ariaLabel: way + ', ' + who + ', by ¼ beat',
        onclick: () => {
          movePlanet(p, engine.pos(p) + by / p.period);
          say(who + ' moved ¼ beat ' + (by > 0 ? 'earlier' : 'later') + '.');
        },
      });
    const note = make('output'),
      octave = (text, by) =>
        make('button', {
          textContent: text,
          ariaLabel: text + ' octave, ' + who,
          onclick: () => {
            el.planetTip.textContent = moveOctave([p], by);
            refresh();
          },
        });
    const began = make('button', {
      className: 'began',
      onclick: () => {
        restoreOctave([p]);
        refresh();
      },
    });
    const extra = [
      pair(
        'Timing',
        make('output', { textContent: '¼ beat' }),
        nudge('◂ Earlier', 0.25),
        nudge('Later ▸', -0.25),
      ),
    ];
    if (!isDrum(p.voice))
      extra.push(pair('Octave', note, octave('▾ Lower', -12), octave('Higher ▴', 12)), began);
    return {
      show() {
        for (const l of lines) l.show();
        note.textContent = noteName(p.n, tr);
        began.hidden = !p.moved;
        began.textContent =
          'Now ' + fromStart(p.moved) + ' · back to ' + noteName(p.n - 12 * p.moved, tr);
      },
      row: make(
        'div',
        {},
        make('div', { className: 'head' }, listen, voice),
        ...lines.map(l => make('div', { className: 'line' }, ...l.parts)),
        ...extra,
      ),
    };
  });
  el.chanceRows.replaceChildren(...rows.map(r => r.row));
  function refresh() {
    for (const r of rows) r.show();
    chanceButtons.forEach((b, j) =>
      b.setAttribute(
        'aria-pressed',
        ps.every((p, i) => p.chance === presets[j][i]),
      ),
    );
  }
  chanceButtons.forEach(
    (b, j) =>
      (b.onclick = () => {
        edit(() =>
          ps.forEach((p, i) => {
            p.chance = presets[j][i];
          }),
        );
        refresh();
      }),
  );
  refresh();
}
el.chanceBtn.onclick = () => {
  el.planetTip.textContent = '';
  buildPlanets();
  el.chanceDialog.showModal();
  el.chanceDialog.scrollTop = 0;
};
function movePlanet(p, phase) {
  edit(() => {
    p.held = false;
    clock.place(p, phase);
    clock.newLoop();
  });
}

// ---- Harmony ------------------------------------------------------------
const heard = tr => (tr.mute || !tr.level ? [] : tr.ps.filter(p => p.on && p.chance && p.level));
const active = tr =>
  heard(tr)
    .filter(p => !isDrum(p.voice))
    .flatMap(p => arpeggio(p.n, tr).map(s => p.n + s));
const listed = ns => ns.map(n => pitchName(n, home)).join(' · ');
function harmony() {
  const set = pitchSet(home),
    name = keyName(home),
    all = compareNotes(tracks.flatMap(active), set);
  el.keyInfo.textContent =
    name.replace('pentatonic', 'pent.').replace('harmonic minor', 'harm. min.') +
    (all.outside.length ? ' · mixed' : '');
  el.keyInfo.setAttribute('aria-label', 'Song key: ' + el.keyInfo.textContent);
  const picked = compareNotes(pitchSet(track()), set);
  el.scaleFit.dataset.extra = !!picked.outside.length;
  el.scaleFit.textContent = picked.outside.length
    ? 'Adds ' + listed(picked.outside) + ' to the song’s key, ' + name
    : 'Fits the song’s key, ' + name;
  el.homeTitle.textContent = name;
  showMoves();
  tell();
  if (!wide && view && view.places[0].tuned !== hasNotes(track())) relayout();
}
// The song's key follows its galaxies: once every pitched one shares a scale, that is the key.
function followKey() {
  const [first, ...rest] = tracks.filter(tr => tr.ps.some(p => !isDrum(p.voice)));
  if (first && rest.every(tr => tr.root === first.root && tr.scale === first.scale))
    home = { root: first.root, scale: first.scale };
}
const pitched = () => tracks.flatMap(tr => tr.ps.filter(p => !isDrum(p.voice)));
const canMove = by =>
  core.canShift(
    pitched().map(p => p.n),
    by,
    drift,
  );
function showMoves() {
  el.moveDown.disabled = !canMove(-1);
  el.moveUp.disabled = !canMove(1);
  el.moveHome.hidden = !drift || !canMove(-drift);
  el.moveHint.textContent = !pitched().length
    ? 'All planets are percussion.'
    : drift
      ? Math.abs(drift) +
        ' semitone' +
        (Math.abs(drift) === 1 ? '' : 's') +
        (drift > 0 ? ' above' : ' below') +
        ' where the song began'
      : 'Where the song began';
}
function moveSong(by) {
  if (!canMove(by)) return;
  edit(() => {
    for (const p of pitched()) p.n += by;
    for (const tr of tracks)
      if (tr.ps.some(p => !isDrum(p.voice))) tr.root = core.wrap(tr.root + by, 12);
    home = { ...home, root: core.wrap(home.root + by, 12) };
    drift += by;
  });
  el.rootNote.value = track().root;
  tracks.forEach(tr => tr.ps.forEach(showPlanet));
  harmony();
}
el.moveDown.onclick = () => moveSong(-1);
el.moveUp.onclick = () => moveSong(1);
el.moveHome.onclick = () => moveSong(-drift);
const FOUND = 'meridian.v3.found';
function tell() {
  if (!wide) memory.set(FOUND, 'yes');
  el.hint.textContent = wide && !memory.get(FOUND) ? 'Tap a galaxy to edit its six planets' : '';
}
el.title.onclick = el.keyInfo.onclick = () => {
  if (titleBar.swiped) return;
  harmony();
  el.aboutTitle.textContent = title;
  el.aboutMood.textContent = scene(tale, home);
  el.pieces.replaceChildren(
    ...tracks.map(tr => {
      const b = make('b', { textContent: tr.name + ' · ' + tr.role });
      b.style.color = tr.ink;
      return make('p', {}, b, piece(tale, tr.i, tr, home));
    }),
  );
  el.keyGuide.showModal();
  el.keyGuide.scrollTop = 0;
};

// ---- Song library -------------------------------------------------------
const notice = (text, bad = false) => {
  el.notice.textContent = text;
  el.notice.dataset.bad = bad;
};
const NOSTORE =
  'This browser is not letting Meridian store songs. You can still play, and back up this mix.';
// Runs a library action and explains the real reason if it fails.
function attempt(fn) {
  try {
    fn();
    return true;
  } catch (e) {
    notice(
      e.name === 'QuotaExceededError'
        ? 'Storage is full. Delete a song or back up first.'
        : e.name === 'SecurityError'
          ? NOSTORE
          : e.message,
      true,
    );
    return false;
  }
}
function listSongs() {
  el.savedSongs.replaceChildren();
  attempt(() => {
    const list = library.list(),
      lost = list.filter(s => s.why).length;
    if (library.rescued) {
      library.rescued = false;
      notice(
        'The saved list was unreadable. The original was set aside on this device and a new list started.',
        true,
      );
    }
    const row = (on, name, toggle, ...rest) => {
      const star = make('button', {
        className: 'star',
        textContent: on ? '★' : '☆',
        ariaLabel: name + ' on the main page',
        onclick: () =>
          attempt(() => {
            if (on && mainSongs().length < 2)
              return notice('Keep at least one song on the main page.', true);
            toggle(!on);
            listSongs();
            notice(name + (on ? ' is off the main page.' : ' is on the main page.'));
            el.savedSongs
              .querySelector('[aria-label="' + CSS.escape(name) + ' on the main page"]')
              ?.focus();
          }),
      });
      star.setAttribute('aria-pressed', on);
      return make('div', {}, star, ...rest);
    };
    el.savedSongs.append(
      ...list.map(({ raw, song, why, replaced }) => {
        const name = song?.title ?? (typeof raw?.title === 'string' ? raw.title : 'Untitled');
        const open = make('button', {
          textContent: why ? name + ' · can’t be opened (' + why + ')' : name,
          disabled: !!why,
          ariaLabel: 'Play ' + name,
          onclick: () => {
            change(song, origin(song));
            el.songSheet.close();
            if (engine.status !== 'playing') engine.start();
            if (replaced)
              say(
                replaced +
                  ' sound' +
                  (replaced > 1 ? 's are' : ' is') +
                  ' not in this version, so Meridian plays instead.',
              );
          },
        });
        const rename = make('button', {
          textContent: 'Rename',
          disabled: !!why,
          ariaLabel: 'Rename ' + name,
          onclick: () => {
            const to = prompt('New name', name);
            if (to !== null)
              attempt(() => {
                const done = library.rename(raw, to);
                if (done && near() === 's:' + name) {
                  start = { ...start, near: 's:' + done };
                  remember();
                }
                listSongs();
                if (done) notice('Renamed to ' + done + '.');
              });
          },
        });
        const remove = make('button', {
          textContent: 'Delete',
          ariaLabel: 'Delete ' + name,
          onclick: () => {
            if (!confirm('Delete “' + name + '”? This can’t be undone.')) return;
            attempt(() => {
              library.remove(raw);
              if (!mainSongs().length) memory.set(MAIN, JSON.stringify(builtIn));
              listSongs();
              notice('Deleted ' + name + '.');
            });
          },
        });
        const r = row(!!raw?.main, name, on => library.feature(raw, on), open, rename, remove);
        if (why) r.firstChild.disabled = true;
        return r;
      }),
      ...builtIn.map(i => {
        const name = book.preset(i).title,
          on = presetsOn().includes(i);
        return row(
          on,
          name,
          yes =>
            memory.set(
              MAIN,
              JSON.stringify(yes ? [...presetsOn(), i] : presetsOn().filter(j => j !== i)),
            ),
          make('button', {
            textContent: name,
            ariaLabel: 'Play ' + name,
            onclick: () => {
              change(book.preset(i), i);
              el.songSheet.close();
              if (engine.status !== 'playing') engine.start();
            },
          }),
          make('small', { textContent: 'Built in' }),
        );
      }),
    );
    if (lost && !el.notice.textContent)
      notice(
        lost +
          ' saved song' +
          (lost > 1 ? 's' : '') +
          ' can’t be opened. The data is kept and included in backups.',
        true,
      );
  });
}
el.songs.onclick = () => {
  el.songName.value = title;
  notice('');
  el.undoSong.hidden = !previous;
  if (previous) el.undoSong.textContent = 'Bring back ' + previous.song.title;
  listSongs();
  el.songSheet.showModal();
  el.songSheet.scrollTop = 0;
};
el.createSong.onclick = () => {
  const song = book.composeSong();
  change(song, origin(song), true);
  el.songSheet.close();
  if (engine.status !== 'playing') engine.start();
};
el.undoSong.onclick = () => {
  const back = previous;
  previous = { song: capture(), start };
  load(back.song, back.start);
  edited = true;
  remember();
  el.songSheet.close();
};
el.saveSong.onclick = () =>
  attempt(() => {
    title = library.save(capture(), el.songName.value);
    el.songName.value = title;
    showTitle();
    start = origin(capture());
    edited = false;
    describe();
    remember();
    listSongs();
    notice('Saved ' + title + '.');
  });
el.backup.onclick = () =>
  attempt(() => {
    let text;
    try {
      text = library.backup(capture(), edited);
    } catch {
      text = JSON.stringify({ app: 'Meridian', format: 1, songs: [capture()] });
    }
    const file = new File([text], 'meridian-songs.json', { type: 'application/json' }),
      phone = matchMedia('(pointer:coarse)').matches;
    if (phone && navigator.canShare?.({ files: [file] }))
      return void navigator.share({ files: [file] }).catch(() => {});
    const a = make('a', { href: URL.createObjectURL(file), download: file.name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
    notice('Backup created.');
  });
el.restore.onclick = () => el.backupFile.click();
el.backupFile.onchange = async () => {
  const file = el.backupFile.files[0];
  el.backupFile.value = '';
  if (!file) return;
  const text = await file.text();
  attempt(() => {
    const c = library.restore(text),
      open = library.openMix(text);
    if (
      open &&
      confirm('This backup also holds the unsaved mix “' + open.title + '”. Add it to your songs?')
    ) {
      library.save(open, open.title);
      c.added++;
    }
    listSongs();
    notice(
      'Added ' +
        c.added +
        ' song' +
        (c.added === 1 ? '' : 's') +
        '.' +
        (c.already ? ' ' + c.already + ' already here.' : '') +
        (c.unreadable ? ' ' + c.unreadable + ' could not be read.' : ''),
      !!c.unreadable,
    );
  });
};

// ---- Drawing ------------------------------------------------------------
const cv = el.sky,
  c = cv.getContext('2d'),
  back = el.backdrop,
  still = matchMedia('(prefers-reduced-motion:reduce)');
let view,
  drew = 0,
  frame = 0,
  stale = true,
  seen = null;
// Phones report audio time in coarse steps. Glide between them so motion stays even.
function glide(wall) {
  const t = engine.now();
  if (!engine.live || !seen || wall - seen.wall > 250) {
    seen = engine.live ? { t, wall } : null;
    return t;
  }
  const next = seen.t + (wall - seen.wall) / 1000,
    off = t - next;
  seen = { t: Math.abs(off) > 0.25 ? t : next + off * 0.04, wall };
  return seen.t;
}
const dot = (x, y, r, paint, g = c) => {
  g.fillStyle = paint;
  g.beginPath();
  g.arc(x, y, r, 0, tau);
  g.fill();
};
const glow = (x, y, r, col, g = c) => {
  const f = g.createRadialGradient(x, y, 0, x, y, r);
  f.addColorStop(0, col);
  f.addColorStop(1, col.slice(0, 7) + '00');
  dot(x, y, r, f, g);
};
// The one source of geometry for the backdrop, the orbits and touch.
function layout() {
  const box = el.app.getBoundingClientRect(),
    s = el.stage.getBoundingClientRect(),
    W = box.width,
    H = box.height,
    x = s.left - box.left,
    y = s.top - box.top,
    w = s.width,
    h = s.height,
    PAD = 26;
  // Only this area is repainted while the planets move.
  const area = { x: Math.max(0, x - PAD), y: Math.max(0, y - PAD) };
  area.w = Math.min(W, x + w + PAD) - area.x;
  area.h = Math.min(H, y + h + PAD) - area.y;
  // A galaxy with pitched planets leaves room for its note names.
  if (!wide) {
    const tuned = hasNotes(track()),
      low = tuned ? 0 : 3,
      half = Math.min(Math.min(W - 6, w + 14) / 2, h / 2 - low);
    // The visualizer leaves its lower corner free for the names.
    return {
      W,
      H,
      area,
      places: [
        {
          tr: track(),
          tuned,
          x: x + w / 2,
          y:
            showing && h > w * 1.25
              ? y + half + low + Math.max(4, (h - 2 * half - 180) / 2)
              : y + h / 2 + low,
          R: Math.max(20, half / (tuned ? 1.2 : 1.09)),
        },
      ],
    };
  }
  if (showing && h > w * 1.25) {
    const at = [
        [0.36, 0.18],
        [0.64, 0.5],
        [0.36, 0.82],
      ],
      R = Math.min(w * 0.33, h * 0.165);
    return {
      W,
      H,
      area,
      places: tracks.map((tr, i) => ({ tr, x: x + w * at[i][0], y: y + h * at[i][1], R })),
    };
  }
  // As big as they fit, D being the edge of the glass: side by side, or one above two.
  const span = Math.min(W - 8, w + 12),
    mid = x + w / 2,
    name = showing ? 0 : W > 700 ? (H > 600 ? 54 : 34) : 22,
    half = W > 700 ? 70 : 44;
  let D = Math.max(16, Math.min((span - 8) / 6, (h - 6 - name) / 2));
  const step = Math.min(span / 3, D * 2.6),
    flat = y + (h - 2 * D - 6 - name) / 2 + D + 6;
  const row = {
    W,
    H,
    area,
    row: true,
    places: tracks.map((tr, i) => ({ tr, x: mid + (i - 1) * step, y: flat, R: D / 1.08 })),
  };
  for (let E = (span - 3) / 4; E > D; E -= 0.5) {
    const out = Math.min(span / 2 - E, E * 1.4),
      room = E * E - (out - half) ** 2;
    // Far enough down to clear the top disc and its name.
    const drop = Math.max(
        Math.sqrt(Math.max(0, (2 * E + 3) ** 2 - out * out)),
        name && room > 0 ? E + name - 2 + Math.sqrt(room) : 0,
      ),
      spare = h - 6 - 2 * E - drop - name;
    if (spare < 0) continue;
    const top = y + 6 + E + spare / 2;
    return {
      W,
      H,
      area,
      places: tracks.map((tr, i) => ({
        tr,
        x: mid + [0, -out, out][i],
        y: i ? top + drop : top,
        R: E / 1.08,
      })),
    };
  }
  return row;
}
const hasNotes = tr => tr.ps.some(p => !isDrum(p.voice));
const orbit = (R, j) => R * (0.25 + 0.15 * j);
const SANS = '"Avenir Next",Avenir,"Nunito Sans",system-ui,sans-serif',
  art = {};
// Centers the galaxy for this view on the orbits. Each is painted the first time it is seen.
function placeGalaxy() {
  const kind = wide ? 'all' : world,
    s = el.stage.getBoundingClientRect(),
    b = el.app.getBoundingClientRect(),
    size = wide
      ? view.row
        ? Math.min(s.width * 1.1, s.height * 1.4)
        : Math.min(s.width * 1.3, 1100)
      : Math.min(view.places[0].R * 3.9, 1300);
  const x = wide ? s.left - b.left + s.width / 2 : view.places[0].x,
    y = !wide
      ? view.places[0].y
      : view.row || showing
        ? s.top - b.top + s.height / 2
        : view.places[0].y * 0.35 + view.places[1].y * 0.65;
  Object.assign(el.galaxy.style, {
    width: size + 'px',
    height: size + 'px',
    left: x - size / 2 + 'px',
    top: y - size / 2 + 'px',
    opacity: wide ? 0.5 : 0.42,
  });
  el.galaxy.style.setProperty('--core', paints[kind][3]);
  if (el.galaxy.firstChild !== (art[kind] ??= paintGalaxy(kind))) {
    el.galaxy.replaceChildren(art[kind]);
    drifting.galaxy(art[kind]);
  }
}
// Paint the other galaxies while nothing is playing, so opening one is instant.
(function ahead() {
  setTimeout(() => {
    const next = ['all', 0, 1, 2].find(k => !art[k]);
    if (next === undefined) return;
    if (!engine.wanted && !engine.live && !document.hidden) art[next] = paintGalaxy(next);
    ahead();
  }, 1800);
})();
function paintBackdrop() {
  const { W, H, area, places, row } = view,
    big = row && W > 700,
    d = Math.min(devicePixelRatio, 2);
  back.width = Math.max(1, W * d);
  back.height = Math.max(1, H * d);
  cv.width = Math.max(1, area.w * d);
  cv.height = Math.max(1, area.h * d);
  Object.assign(cv.style, {
    left: area.x + 'px',
    top: area.y + 'px',
    width: area.w + 'px',
    height: area.h + 'px',
  });
  const g = back.getContext('2d');
  g.setTransform(d, 0, 0, d, 0, 0);
  c.setTransform(d, 0, 0, d, -area.x * d, -area.y * d);
  let seed = 22;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  placeGalaxy();
  if (starry())
    for (let i = 0; i < (W * H) / 520; i++) {
      // Stars fade out behind the controls so text stays clear.
      const x = rnd() * W,
        y = rnd() * H,
        r = rnd() ** 5 * 1.15 + 0.25,
        dim = !showing && y > area.y + area.h - 20 && W < 900 ? 0.25 : 1;
      g.globalAlpha = (rnd() * 0.7 + 0.15) * dim;
      dot(x, y, r, '#d5eaff', g);
      if (r > 1.34 && dim === 1) glow(x, y, 7, '#84bbff66', g);
    }
  g.globalAlpha = 1;
  for (const { tr, x, y, R } of places) {
    // A tinted glass disc keeps the orbits clear of the galaxy behind them.
    glow(x, y, R * 1.4, tr.sky + '3d', g);
    const disc = g.createRadialGradient(x, y, R * 0.1, x, y, R * 1.08);
    disc.addColorStop(0, tr.sky + '59');
    disc.addColorStop(0.75, '#0d0c2459');
    disc.addColorStop(1, tr.sky + '33');
    dot(x, y, R * 1.08, '#07071a80', g);
    dot(x, y, R * 1.08, disc, g);
    if (wide && !showing) {
      g.textAlign = 'center';
      g.fillStyle = tr.ink;
      g.shadowColor = '#050816';
      g.shadowBlur = 12 * d;
      g.font = '500 ' + (big ? 17 : Math.min(14, Math.max(10, W / 36))) + 'px ' + SANS;
      const ty = y + R * 1.08 + (big ? 21 : 12);
      g.save();
      g.translate(x, ty);
      g.scale(3.2, 1);
      g.shadowBlur = 0;
      glow(0, 0, big ? 30 : 17, '#07071ad9', g);
      g.restore();
      g.fillStyle = tr.ink;
      for (let i = 0; i < 2; i++)
        g.fillText([...tr.name.toUpperCase()].join('\u200A'), x, y + R * 1.08 + (big ? 26 : 16));
      if (big && H > 600) {
        g.font = '500 13px ' + SANS;
        g.fillStyle = '#b9b8d6';
        g.fillText(tr.role, x, y + R * 1.08 + 46);
      }
      g.shadowBlur = 0;
    }
    g.save();
    g.translate(x, y);
    g.strokeStyle = '#ffda94b0';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -R * 1.075);
    g.stroke();
    // The rim is one bar: four beats, each in four steps.
    for (let i = 0; i < 16; i++) {
      const beat = i % 4 === 0;
      g.fillStyle = beat ? '#efeaff73' : '#cfc8ff33';
      g.fillRect(-0.6, -R * 1.076, 1.2, beat ? Math.max(5, R * 0.05) : Math.max(2.5, R * 0.022));
      g.rotate(tau / 16);
    }
    g.translate(0, -R * 1.076);
    g.rotate(tau / 8);
    g.fillStyle = '#ffdc98';
    g.fillRect(-3, -3, 6, 6);
    g.restore();
    glow(x, y, R * 0.51, tr.sun[1] + '55', g);
    glow(x, y, R * 0.25, tr.sun[1] + 'ba', g);
    for (const p of tr.ps) paintSprite(p, R, d);
    const sun = g.createRadialGradient(x, y, 0, x, y, R * 0.103);
    sun.addColorStop(0, '#fffdf4');
    sun.addColorStop(0.7, tr.sun[0]);
    sun.addColorStop(1, tr.sun[1]);
    dot(x, y, R * 0.103, sun, g);
  }
}
const shade = paintShade(),
  flash = p => {
    p.flash = performance.now();
    draw();
  };
const SWEEP = 1.224;
// A planet with its glow and trail, painted once at angle zero and then only turned.
function paintSprite(p, R, d) {
  const r = orbit(R, p.j),
    s = (p.size = Math.max(wide ? 2.8 : 5, R * planetSizes[p.j])),
    pad = s * 3 + 2,
    left = r * Math.cos(SWEEP) - pad,
    top = -r * Math.sin(SWEEP) - pad,
    k = document.createElement('canvas');
  k.width = Math.ceil((r + pad - left) * d);
  k.height = Math.ceil((pad - top) * d);
  const g = k.getContext('2d');
  g.setTransform(d, 0, 0, d, -left * d, -top * d);
  g.lineWidth = 2;
  g.strokeStyle = p.color;
  for (let i = 0, span = SWEEP / 48; i < 48; i++) {
    g.globalAlpha = (1 - i / 48) * 0.78;
    g.beginPath();
    g.arc(0, 0, r, -(i + 1) * span, -i * span + 0.002);
    g.stroke();
  }
  g.globalAlpha = 1;
  glow(r, 0, s * 3, p.color + '56', g);
  p.sprite = { k, left, top, w: k.width / d, h: k.height / d };
}
function drawPlanet(p, cx, cy, R, t, wall) {
  const r = orbit(R, p.j),
    a = clock.at(p, t) * tau - tau / 4,
    s = p.size,
    x = (p.x = cx + r * Math.cos(a)),
    y = (p.y = cy + r * Math.sin(a)),
    { k, left, top, w, h } = p.sprite;
  c.globalAlpha = p.on ? 1 : 0.29;
  c.strokeStyle = '#d5d0ff3d';
  c.lineWidth = 1;
  c.beginPath();
  c.arc(cx, cy, r, 0, tau);
  c.stroke();
  c.save();
  c.translate(cx, cy);
  c.rotate(a);
  c.drawImage(k, left, top, w, h);
  c.restore();
  c.drawImage(p.body, x - (s * BODY) / 2, y - (s * BODY) / 2, s * BODY, s * BODY);
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.drawImage(shade, -s, -s, 2 * s, 2 * s);
  c.restore();
  // Arrows above or below a planet show the octave its pattern just played.
  const fade = core.arrowFade(clock.at(p, t));
  if (p.heard && fade && !isDrum(p.voice)) {
    const up = p.heard > 0 ? -1 : 1,
      z = Math.max(3.4, s * 0.62);
    c.fillStyle = p.color;
    c.globalAlpha = fade * (p.on ? 1 : 0.38);
    for (let i = 0; i < Math.abs(p.heard); i++) {
      const v = y + up * (s + 3 + i * (z + 2.5));
      c.beginPath();
      c.moveTo(x - z, v);
      c.lineTo(x + z, v);
      c.lineTo(x, v + up * z * 1.25);
      c.fill();
    }
  }
  const f = 1 - (wall - p.flash) * 0.0018;
  if (f > 0) {
    c.globalAlpha = f;
    glow(cx, cy - r, Math.min(35, R * 0.23) * (showing ? 1.5 : 1), p.color);
    if (!still.matches) {
      c.strokeStyle = p.color;
      c.beginPath();
      c.arc(x, y, s + (1 - f) * (showing ? R * 0.3 : 28), 0, tau);
      c.stroke();
    }
  }
  c.globalAlpha = 1;
  return f > 0;
}
// The button of the planet that is playing lights up with it.
const shine = p =>
  p.b.firstChild.animate(
    [
      { filter: 'brightness(1.7) drop-shadow(0 0 5px ' + p.color + ')', transform: 'scale(1.14)' },
      { filter: 'brightness(1)', transform: 'none' },
    ],
    { duration: 520, easing: 'ease-out' },
  );
// The dial. A light goes around once a bar at the galaxy's own tempo, and every note leaves a
// dash where it fell. An open galaxy also names its notes in the circle
// of fifths, home at the top.
const barAt = (tr, t) => core.wrap(tr.beat + ((t - clock.t0) * clock.rate(tr)) / 60, 4) / 4;
function mark(p, t, shift, wall) {
  const tr = p.tr,
    beat = tr.beat + ((t - clock.t0) * clock.rate(tr)) / 60;
  tr.marks.push({ at: core.wrap(beat, 4) / 4, beat, color: p.color });
  if (tr.marks.length > 60) tr.marks.shift();
  // Only a galaxy whose note names are on screen lights them. Others would collect notes unseen.
  const named = view.places.some(q => q.tr === tr && q.tuned);
  if (named && !isDrum(p.voice))
    for (const [i, s] of arpeggio(p.n, tr).entries())
      tr.rung.push({
        n: core.wrap(p.n + shift + s, 12),
        color: p.color,
        wall: wall + (i * 15000) / clock.rate(tr),
      });
}
function drawDial({ tr, x, y, R, tuned }, t, wall) {
  const rim = R * 1.045,
    thin = Math.max(1.3, R * 0.011),
    now = tr.beat + ((t - clock.t0) * clock.rate(tr)) / 60,
    head = barAt(tr, t) * tau - tau / 4;
  const arc = (from, to) => {
    c.beginPath();
    c.arc(x, y, rim, from, to);
    c.stroke();
  };
  const run = engine.live ? 1 : engine.slowing;
  if (run) {
    // A soft trail with no hard edge at either end.
    c.strokeStyle = tr.ink;
    c.lineWidth = thin;
    for (let i = 0; i < 28; i++) {
      c.globalAlpha = 0.34 * run * Math.min(1, (i + 1) / 4) * (1 - i / 28) ** 1.6;
      arc(head - (i + 1) * 0.045, head - i * 0.045);
    }
  }
  // Each note leaves a thin dash that fades over a bar and a half, so the rhythm's shape stays.
  tr.marks = tr.marks.filter(m => now - m.beat < 6 && now - m.beat > -1);
  for (const m of tr.marks) {
    const age = Math.max(0, now - m.beat),
      fresh = Math.exp(-age * 3),
      a = m.at * tau - tau / 4,
      half = 0.022 + 0.02 * fresh;
    c.strokeStyle = m.color;
    c.globalAlpha = (1 - age / 6) ** 1.4 * (0.34 + 0.3 * fresh);
    c.lineWidth = thin * (1.5 + fresh);
    arc(a - half, a + half);
  }
  let lit = false;
  tr.rung = tr.rung.filter(n => wall - n.wall < 750);
  if (tuned) {
    const set = pitchSet(tr),
      size = Math.max(11, Math.min(19, R * 0.085));
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let i = 0; i < 12; i++) {
      const n = (tr.root + i * 7) % 12,
        a = (i / 12) * tau - tau / 4,
        far = R * 1.14 + (R < 130 ? 3 : 0),
        u = x + far * Math.cos(a),
        v = y + far * Math.sin(a),
        on = tr.rung.findLast(k => k.n === n && k.wall <= wall),
        f = on ? 1 - (wall - on.wall) / 750 : 0;
      // Outside the scale, in the scale, or playing now.
      const inside = set.includes(n),
        rest = !inside ? 0.17 : i ? 0.72 : 0.95;
      if (f) {
        c.globalAlpha = f * 0.6;
        glow(u, v, size * 1.4, on.color);
      }
      c.globalAlpha = rest + (0.95 - rest) * f;
      c.font = '600 ' + (size * (1 + 0.15 * f)).toFixed(1) + 'px ' + SANS;
      c.fillStyle = f > 0.15 ? '#fff' : inside ? tr.ink : '#c4c0dc';
      c.fillText(pitchName(n, tr), u, v);
    }
    c.textBaseline = 'alphabetic';
  }
  lit = tr.rung.length > 0;
  c.globalAlpha = 1;
  return lit;
}
// Draws one frame, and asks for another only while something is moving.
function draw() {
  if (frame || document.hidden) return;
  frame = requestAnimationFrame(wall => {
    frame = 0;
    if (stale) {
      stale = false;
      if (showing) nameView();
      view = layout();
      if (showing && wide) el.showBrand.style.setProperty('--beside', view.places[1].y + 'px');
      paintBackdrop();
      if (starry()) fitSky();
    }
    const t = glide(wall),
      since = Math.min(100, wall - (drew || wall));
    let lit = false;
    drew = wall;
    while (engine.hits[0]?.t <= t) {
      const { p, shift, t: when } = engine.hits.shift(),
        heard = shift / 12;
      p.flash = wall;
      mark(p, when, shift, wall);
      if (!wide && !showing && p.tr === track()) shine(p);
      if (starry() || spiral()) drifting.hit(p, p.voice === KICK);
      if (heard !== p.heard) {
        p.heard = heard;
        showPlanet(p);
      }
    }
    c.clearRect(view.area.x, view.area.y, view.area.w, view.area.h);
    for (const place of view.places) {
      const { tr, x, y, R } = place;
      lit = drawDial(place, t, wall) || lit;
      for (const p of tr.ps) lit = drawPlanet(p, x, y, R, t, wall) || lit;
    }
    for (const tr of tracks) if (!view.places.some(q => q.tr === tr && q.tuned)) tr.rung.length = 0;
    if (starry() || spiral())
      drifting.frame(clock.total + ((t - clock.t0) * clock.bpm) / 60, since);
    countdown(t);
    if (engine.live || lit || engine.slowing) draw();
    else drew = 0;
  });
}
// ---- Moving sky ---------------------------------------------------------
const SKY = 'meridian.v3.sky',
  KICK = instruments.indexOf('Kick'),
  drifting = makeSky(
    el.far,
    el.near,
    tracks.flatMap(tr => tr.ps),
    () => still.matches,
  );
// What shows behind the galaxies while composing. The visualizer always has both.
const spiral = () => showing || el.bgGalaxy.checked,
  starry = () => showing || el.bgStars.checked;
function dressSky() {
  el.galaxy.hidden = !spiral();
  el.far.hidden = el.near.hidden = !starry();
  relayout();
}
for (const [box, key] of [
  [el.bgGalaxy, SKY + '.galaxy'],
  [el.bgStars, SKY + '.stars'],
]) {
  // Someone who had turned the whole sky off keeps it off.
  box.checked = (memory.get(key) ?? memory.get(SKY)) !== 'off';
  box.onchange = () => {
    memory.set(key, box.checked ? 'on' : 'off');
    dressSky();
  };
}
// Everything stays above the sliders, except in the visualizer.
function fitSky() {
  const { W, H, places } = view,
    b = el.app.getBoundingClientRect(),
    s = el.stage.getBoundingClientRect();
  drifting.resize(
    {
      W,
      H,
      top: showing ? H * 0.05 : Math.max(20, s.top - b.top - 60),
      bottom: showing ? H * 0.95 : s.bottom - b.top - 8,
    },
    (x, y) => places.every(q => Math.hypot(q.x - x, q.y - y) > q.R * 1.1),
  );
}
function relayout() {
  stale = true;
  draw();
}
new ResizeObserver(relayout).observe(el.stage);
addEventListener('resize', relayout);

// ---- Touch --------------------------------------------------------------
const point = e => {
  const b = el.app.getBoundingClientRect();
  return [e.clientX - b.left, e.clientY - b.top];
};
const nearest = (x, y) =>
  wide
    ? null
    : planets()
        .map(p => [p, Math.hypot(x - p.x, y - p.y)])
        .filter(([p, d]) => d < Math.max(23, p.size + 7))
        .sort((a, b) => a[1] - b[1])[0]?.[0];
const angle = (x, y) => Math.atan2(y - view.places[0].y, x - view.places[0].x) / tau;
let press = null;
// Only a touch that lands on a planet stops the page from scrolling.
cv.addEventListener(
  'touchstart',
  e => {
    if (!showing && e.touches.length === 1 && view && nearest(...point(e.touches[0])))
      e.preventDefault();
  },
  { passive: false },
);
cv.onpointerdown = e => {
  if (press || e.button || !view) return;
  if (showing) {
    if (!swiped) {
      hurry();
      swiped = { x: e.clientX, y: e.clientY, id: e.pointerId };
      cv.setPointerCapture(e.pointerId);
    }
    return;
  }
  const [x, y] = point(e),
    p = nearest(x, y);
  press = { id: e.pointerId, x, y, p };
  if (p) {
    cv.setPointerCapture(e.pointerId);
    engine.preview(p);
    flash(p);
  }
};
cv.onpointermove = e => {
  if (swiped) {
    // The galaxies follow the finger, and the names follow a little less.
    const dx = e.clientX - swiped.x;
    if (swiped.id === e.pointerId && Math.abs(dx) > 8 && !still.matches) {
      for (const s of slides()) s.style.translate = dx + 'px 0';
      el.showInfo.style.translate = dx * 0.4 + 'px 0';
    }
    return;
  }
  if (showing) {
    cv.style.cursor = '';
    return;
  }
  const [x, y] = point(e);
  if (!press) {
    cv.style.cursor = wide ? 'pointer' : nearest(x, y) ? 'grab' : 'default';
    return;
  }
  const { p } = press;
  if (e.pointerId !== press.id) return;
  if (Math.hypot(x - press.x, y - press.y) >= (e.pointerType === 'mouse' ? 5 : 8))
    press.moved = true;
  if (!p || !press.moved) return;
  if (!drag) {
    // Hold the planet where it is now, and keep the finger's distance from it.
    drag = p;
    press.offset = engine.pos(p) - angle(x, y);
    cv.style.cursor = 'grabbing';
    engine.edit(() => {
      p.held = true;
    });
  }
  p.pos = p.done + core.frac(angle(x, y) + press.offset);
  draw();
};
// In the visualizer a swipe turns the carousel, a tap on a galaxy opens it, and a tap
// anywhere else shows or hides the controls.
let swiped = null;
const release = e => {
  if (swiped) {
    const { x, y, id } = swiped,
      dx = e.clientX - x,
      dy = e.clientY - y;
    if (id !== e.pointerId) return;
    swiped = null;
    if (!showing) return;
    if (e.type === 'pointerup' && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy))
      return void swing(dx < 0 ? 1 : -1, dx);
    for (const s of [...slides(), el.showInfo]) s.style.translate = '';
    if (e.type !== 'pointerup' || Math.hypot(dx, dy) > 12) return;
    const [u, v] = point(e),
      hit = wide && view.places.find(q => Math.hypot(q.x - u, q.y - v) < q.R * 1.08);
    if (hit) hurry().then(() => turnView(hit.tr.i + 1, { at: hit }));
    else if (
      e.pointerType !== 'mouse' &&
      el.app.classList.contains('bar') &&
      engine.status === 'playing'
    )
      hideBar();
    else revealBar();
    return;
  }
  if (!press || e.pointerId !== press.id) return;
  const { p, moved, x, y } = press;
  press = null;
  cv.style.cursor = 'default';
  if (drag) {
    movePlanet(drag, drag.pos);
    drag = null;
  } else if (wide && !moved && !p && e.type === 'pointerup') {
    const hit = view.places
      .map(q => [q, Math.hypot(q.x - x, q.y - y)])
      .sort((a, b) => a[1] - b[1])[0];
    if (hit[1] < hit[0].R * 1.12 + 22) focusTrack(hit[0].tr.i);
  }
};
cv.onpointerup = cv.onpointercancel = cv.onlostpointercapture = release;

// ---- Playback report and startup ---------------------------------------
el.help.onclick = () => {
  for (const d of el.guide.querySelectorAll('details')) d.open = false;
  el.guide.showModal();
  el.guide.scrollTop = 0;
};
// One Help section at a time. The heading that was tapped stays where it is on the screen.
el.guide.addEventListener('click', e => {
  const head = e.target.closest('summary'),
    box = head?.parentElement;
  if (!box || box.open) return;
  e.preventDefault();
  const top = head.getBoundingClientRect().top;
  for (const d of el.guide.querySelectorAll('details')) d.open = d === box;
  el.guide.scrollTop += head.getBoundingClientRect().top - top;
});
el.reportBox.ontoggle = () => {
  const time = ms => new Date(ms).toTimeString().slice(0, 8),
    x = engine.ctx;
  el.route.checked = engine.element;
  el.report.textContent = [
    'Meridian V3.1 · ' +
      (installed ? 'installed app' : 'browser tab') +
      ' · ' +
      innerWidth +
      '×' +
      innerHeight +
      ' of ' +
      screen.width +
      '×' +
      screen.height,
    navigator.userAgent,
    'Audio: ' +
      (x ? x.state + ', ' + x.sampleRate + ' Hz' : 'not started') +
      ' · player state: ' +
      engine.status,
    'Audio session: ' +
      (navigator.audioSession?.type ?? 'not supported') +
      ' · media controls: ' +
      ('mediaSession' in navigator ? 'supported' : 'not supported'),
    'Offline copy: ' +
      (navigator.serviceWorker?.controller ? 'ready' : 'not active') +
      ' · hits skipped: ' +
      clock.skipped +
      ' · slowest audio: ' +
      Math.round(engine.slowest * 100) +
      '% of real time',
    '',
    ...engine.log.map(([t, text]) => time(t) + '  ' + text),
  ].join('\n');
};
el.route.onchange = () => {
  const on = (engine.element = el.route.checked),
    playing = engine.wanted;
  memory.set(ROUTE, on ? 'element' : 'direct');
  engine.stop();
  if (engine.ctx) engine.close();
  if (playing) engine.start();
  el.reportBox.ontoggle();
};
el.copyReport.onclick = () =>
  navigator.clipboard.writeText(el.report.textContent).then(
    () => {
      el.copyReport.textContent = 'Copied';
    },
    () => getSelection().selectAllChildren(el.report),
  );

el.prev.innerHTML = icon('M15 6l-6 6 6 6') + '<span></span>';
el.next.innerHTML = icon('M9 6l6 6-6 6') + '<span></span>';
el.songSheet.addEventListener('close', showTitle);
el.songPrev.innerHTML = icon('M19 5v14L9 12zM6 5v14');
el.songNext.innerHTML = icon('M5 5v14l10-7zM18 5v14');
pinNames(memory.get(PIN) === 'on');
el.reset.innerHTML = icon('M4 10a8 8 0 1 1 1 7M4 4v6h6');
if (!recall()) load(book.preset(0), 0);
fill(el.volume);
sameVolume();
showState();
dressSky();
if (
  ('serviceWorker' in navigator && !['localhost', '127.0.0.1'].includes(location.hostname)) ||
  location.search === '?offline'
)
  navigator.serviceWorker?.register('sw.js').catch(() => {});
// For the console and the browser tests.
globalThis.meridian = {
  engine,
  tracks,
  core,
  book,
  library,
  capture,
  load,
  change,
  focusTrack,
  setScale,
  moveSong,
  layout,
  sky: drifting,
  get state() {
    return { title, home, drift, start, previous, edited, wide, world };
  },
};
