// The Celestials page: sound, volume, hit chance, timing, octave and movement of each planet.
import { chancePatterns, noteName, pitchSet } from '../core.js';
import { canMoveEachNote } from '../movement.js';
import { instruments, isDrum, isPitched, lowVoices } from '../songs.js';
import { el, fill, make } from './dom.js';
import { engine, openPlanets, openTrack } from './session.js';
import { look, portrait, showPlanet } from './looks.js';
import { say } from './status.js';
import { draw, flash } from './stage.js';
import { changed, edit } from './editing.js';
import { fillArps, fillMoves, fillOctaves, ownChoice } from './movement.js';
import { fromStart, moveOctave, restoreOctave } from './octaves.js';
import { fromBeginning, nudge, restoreTiming } from './timing.js';

el.chanceBtn.onclick = () => {
  el.planetTip.textContent = '';
  for (const p of openPlanets()) look(p).more = false;
  showPlanets();
  el.chanceDialog.showModal();
  el.chanceDialog.scrollTop = 0;
};

// ---- Sounds -------------------------------------------------------------
const soundGroups = [
  ['Piano & melody', [11, 25, 12, 6, 26, 1, 13, 0, 14, 4]],
  ['Strings, winds & pads', [15, 16, 17, 2, 3]],
  ['Synth pads', [27, 28, 29, 30, 31]],
  ['Synths', [32, 33, 34, 37]],
  ['Space synths', [38, 41, 43, 45, 39, 40, 42]],
  ['Bass · sounds an octave lower', lowVoices],
  ['Drums & percussion', [7, 8, 9, 10, 20, 21, 22, 23, 24]],
];
const soundMenu = label =>
  make(
    'select',
    { ariaLabel: label + ' sound' },
    ...soundGroups.map(([label, voices]) =>
      make('optgroup', { label }, ...voices.map(v => new Option(instruments[v], v))),
    ),
  );
// Gives the open galaxy's planets new sounds. Gaps in the list leave a planet as it is.
function setVoices(voices, sample) {
  const track = openTrack(),
    { planets } = track,
    scale = pitchSet(track);
  let stray = false;
  edit(() =>
    planets.forEach((p, i) => {
      const voice = voices[i] ?? p.voice;
      if (isDrum(p.voice) && !isDrum(voice) && !scale.includes(p.n % 12)) stray = true;
      p.voice = voice;
    }),
  );
  planets.forEach(showPlanet);
  showPlanets();
  el.planetTip.textContent = stray
    ? 'A drum changed to a pitched sound kept its old note, which is outside this scale. You may want to retune it.'
    : '';
  engine.preview(sample);
  draw();
}
const sets = [
    [26, 6, 13, 1, 11, 25],
    [9, 7, 8, 20, 22, 10],
  ],
  setButtons = [...el.sets.children];
setButtons.forEach(
  (button, i) => (button.onclick = () => setVoices(sets[i], openTrack().planets[0])),
);

// ---- Page ---------------------------------------------------------------
const chanceButtons = [...el.chanceDialog.querySelectorAll('nav button')];
function showPlanets() {
  const track = openTrack(),
    { planets } = track,
    chances = [Array(6).fill(100), ...chancePatterns[track.index]],
    rows = planets.map(p => planetRow(p, refresh));
  function refresh() {
    for (const row of rows) row.show();
    chanceButtons.forEach((button, i) =>
      button.setAttribute(
        'aria-pressed',
        planets.every((p, j) => p.chance === chances[i][j]),
      ),
    );
  }
  chanceButtons.forEach(
    (button, i) =>
      (button.onclick = () => {
        edit(() => planets.forEach((p, j) => (p.chance = chances[i][j])));
        refresh();
      }),
  );
  setButtons.forEach((button, i) =>
    button.setAttribute(
      'aria-pressed',
      planets.every((p, j) => p.voice === sets[i][j]),
    ),
  );
  el.chanceTitle.textContent = track.name + ' · ' + track.role;
  el.allSounds.replaceChildren(make('span', { textContent: 'All planets' }), allSounds(planets));
  el.chanceRows.replaceChildren(...rows.map(row => row.element));
  refresh();
}
function allSounds(planets) {
  const menu = soundMenu('All planets'),
    mixed = new Option('Mixed', -1);
  mixed.disabled = true;
  menu.add(mixed);
  menu.value = planets.every(p => p.voice === planets[0].voice) ? planets[0].voice : -1;
  menu.onchange = () => setVoices(Array(6).fill(+menu.value), planets[2]);
  return menu;
}

// ---- One planet ---------------------------------------------------------
// `refresh` updates the whole page after a change.
function planetRow(p, refresh) {
  const who = 'Planet ' + (p.index + 1) + ' ' + instruments[p.voice],
    { color } = look(p);
  const listen = make('button', { ariaLabel: 'Preview ' + who }, portrait(p));
  listen.onclick = () => {
    engine.preview(p);
    flash(p);
  };
  const sound = soundMenu('Planet ' + (p.index + 1));
  sound.value = p.voice;
  sound.style.color = color;
  sound.onchange = () => {
    const voices = [];
    voices[p.index] = +sound.value;
    setVoices(voices, p);
    // The page was rebuilt, so return to the same menu.
    el.chanceRows.children[p.index].querySelector('select').focus();
  };
  const volume = slideLine(
    { label: 'Volume', max: 150, who, color, refresh },
    {
      get: () => Math.round(p.level * 100),
      set(percent) {
        const level = percent / 100;
        // Silent planets are not scheduled, so crossing zero replans the notes.
        if (!level !== !p.level) edit(() => engine.setPlanet(p, level));
        else {
          engine.setPlanet(p, level);
          changed();
        }
      },
    },
  );
  const chance = slideLine(
    { label: 'Hit chance', max: 100, who, color, refresh },
    { get: () => p.chance, set: percent => edit(() => (p.chance = percent)) },
  );
  const extras = [timingLine(p, who, refresh)];
  if (isPitched(p)) extras.push(octaveLine(p, who, refresh), movementLines(p, who, refresh));
  const parts = [volume, chance, moreLines(p, who, extras)];
  return {
    show: () => parts.forEach(part => part.show()),
    element: make(
      'div',
      {},
      make('div', { className: 'head' }, listen, sound),
      ...parts.flatMap(part => part.elements),
    ),
  };
}
// Everything past volume and hit chance, folded away. While closed, its heading names what has
// been changed inside.
function moreLines(p, who, parts) {
  const changes = make('span', { className: 'changes' }),
    summary = make('summary', {}, make('span', { textContent: 'More' }), changes),
    fold = make(
      'details',
      {
        className: 'more',
        // The page is rebuilt when a sound changes, so what was open is kept with the planet.
        open: !!look(p).more,
        ontoggle: () => (look(p).more = fold.open),
      },
      summary,
      ...parts.flatMap(part => part.elements),
    );
  return {
    elements: [fold],
    show() {
      for (const part of parts) part.show();
      const pitched = isPitched(p),
        changed = [
          [p.early, 'Timing'],
          [pitched && p.moved, 'Octave'],
          [pitched && p.arp !== null, 'Arpeggio'],
          [pitched && p.octave !== null, 'Pattern'],
        ].flatMap(([is, name]) => (is ? [name] : []));
      changes.textContent = changed.join(' · ');
      summary.setAttribute(
        'aria-label',
        'More settings for ' + who + (changed.length ? ', changed: ' + changed.join(', ') : ''),
      );
    },
  };
}
function slideLine({ label, max, who, color, refresh }, { get, set }) {
  const value = make('output'),
    slider = make('input', {
      type: 'range',
      min: 0,
      max,
      ariaLabel: who + ' ' + label.toLowerCase(),
      oninput() {
        set(+slider.value);
        refresh();
      },
    });
  slider.style.setProperty('--ink', color);
  return {
    elements: [
      make('div', { className: 'line' }, make('span', { textContent: label }), slider, value),
    ],
    show() {
      slider.value = get();
      fill(slider);
      value.textContent = get() + '%';
      slider.setAttribute('aria-valuetext', value.textContent);
    },
  };
}
const pairLine = (label, before, middle, after) =>
  make(
    'div',
    { className: 'line oct' },
    make('span', { textContent: label }),
    before,
    middle,
    after,
  );
// A line that says how far something has moved, and takes it back when tapped.
const wayBack = onclick => make('button', { className: 'began', onclick });
function timingLine(p, who, refresh) {
  const step = (way, beats) =>
    make('button', {
      textContent: way,
      ariaLabel: way + ', ' + who + ', by ¼ beat',
      onclick() {
        nudge(p, beats);
        refresh();
        say(who + ' moved ¼ beat ' + (beats > 0 ? 'earlier' : 'later') + '.');
      },
    });
  const amount = make('output', { textContent: '¼ beat' }),
    began = wayBack(() => {
      restoreTiming(p);
      refresh();
      say(who + ' is back where it started.');
    });
  return {
    elements: [pairLine('Timing', step('◂ Earlier', 0.25), amount, step('Later ▸', -0.25)), began],
    show() {
      began.hidden = !p.early;
      began.textContent = p.early
        ? 'Now ' + fromBeginning(p.early) + ' than the start · back to start'
        : '';
    },
  };
}
function octaveLine(p, who, refresh) {
  const note = make('output'),
    step = (way, semitones) =>
      make('button', {
        textContent: way,
        ariaLabel: way + ' octave, ' + who,
        onclick() {
          el.planetTip.textContent = moveOctave([p], semitones);
          refresh();
        },
      }),
    began = wayBack(() => {
      restoreOctave([p]);
      refresh();
    });
  return {
    elements: [pairLine('Octave', step('▾ Lower', -12), note, step('Higher ▴', 12)), began],
    show() {
      note.textContent = noteName(p.n, p.track);
      began.hidden = !p.moved;
      began.textContent =
        'Now ' + fromStart(p.moved) + ' · back to ' + noteName(p.n - 12 * p.moved, p.track);
    },
  };
}
// A planet's own arpeggio and octave pattern, or its galaxy's.
function movementLines(p, who, refresh) {
  const choice = (label, name, change) => {
    const menu = make('select', {
        ariaLabel: who + ' ' + name,
        onchange() {
          edit(() => change(menu.value));
          look(p).heard = 0;
          showPlanet(p);
          refresh();
        },
      }),
      line = make('div', { className: 'line choice' }, make('span', { textContent: label }), menu);
    return { menu, line };
  };
  const arp = choice('Arpeggio', 'arpeggio', value => (p.arp = ownChoice(value))),
    octave = choice('Pattern', 'octave pattern', value => {
      const own = ownChoice(value);
      p.octave = own === null ? null : +own;
    }),
    moves = choice('Moves with', 'pattern moves with', value => (p.eachNote = value === 'note'));
  fillArps(arp.menu, true);
  fillOctaves(octave.menu, true);
  fillMoves(moves.menu);
  return {
    elements: [arp.line, octave.line, moves.line],
    show() {
      arp.menu.value = p.arp ?? '';
      octave.menu.value = p.octave ?? '';
      moves.menu.value = p.eachNote ? 'note' : 'crossing';
      // A planet that follows its galaxy's pattern also moves the way its galaxy does.
      moves.line.hidden = p.octave === null || !canMoveEachNote(p);
    },
  };
}
