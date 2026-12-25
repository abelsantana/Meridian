// Each galaxy's row of controls, the ensemble tempo, Beat Lock and the master volume.
import { Form, newSeed } from '../form.js';
import { el, fill, icon, make } from './dom.js';
import { clock, engine, mix, tracks } from './session.js';
import { look, portrait, showPlanet } from './looks.js';
import { say } from './status.js';
import { showRates } from './readouts.js';
import { changed, edit } from './editing.js';
import { focusTrack } from './focus.js';
import { remember } from './working.js';

const SPEAKER = 'M3 9h4l5-5v16l-5-5H3Z ',
  MUTED = 'M16 9l6 6m0-6-6 6',
  WAVES = 'M16 8q4 4 0 8 M19 5q7 7 0 14';
function showMute(track) {
  const { speaker } = look(track);
  speaker.innerHTML = icon(SPEAKER + (track.mute ? MUTED : WAVES));
  speaker.setAttribute('aria-pressed', track.mute);
  speaker.setAttribute('aria-label', (track.mute ? 'Unmute ' : 'Mute ') + track.name);
  engine.setLevel(track);
}
// Shows a song's own levels, mutes and notes.
export function showTracks() {
  for (const track of tracks) {
    const { slider } = look(track);
    slider.value = track.level * 100;
    fill(slider);
    showMute(track);
    track.planets.forEach(showPlanet);
  }
}

// ---- Tempo --------------------------------------------------------------
const HOLD = 400,
  REPEAT = 95;
// − and + for one galaxy, or for the ensemble when there is no track. Holding repeats.
function stepper(track) {
  const name = track?.name ?? 'Ensemble',
    readout = make('output', { ariaLabel: name + ' BPM' });
  // Returns whether holding the button should go on.
  const turn = delta => {
    const locked = track && mix.matched,
      blocked = edit(() => (locked ? clock.match(track, delta) : clock.step(track, delta)));
    showRates();
    if (!blocked) return !locked;
    say(whyBlocked(track, blocked, delta));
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
        if (turn(delta)) repeat = setInterval(() => turn(delta) || stop(), REPEAT);
      }, HOLD);
    };
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = b.onblur = stop;
    b.onclick = e => {
      if (!held || !e.detail) turn(delta);
      held = false;
    };
    return b;
  };
  if (track) look(track).readout = readout;
  const steps = make(
    'div',
    { className: 'steps', ariaLabel: name + ' tempo' },
    button(-1),
    readout,
    button(1),
  );
  steps.setAttribute('role', 'group');
  return steps;
}
function whyBlocked(track, blocked, delta) {
  const limit = delta > 0 ? 'fastest' : 'slowest';
  if (track) return track.name + ' is at its ' + limit + ' tempo.';
  if (!blocked.length) return 'The ensemble is at its ' + limit + ' tempo.';
  const names = blocked.map(t => t.name + ' is already at ' + (delta > 0 ? 320 : 10) + ' BPM');
  return names.join(', ') + ', so the ensemble can’t go ' + (delta > 0 ? 'faster.' : 'slower.');
}
el.match.onclick = () => {
  mix.matched = !mix.matched;
  if (mix.matched) edit(() => clock.matchAll());
  showRates();
  say(
    mix.matched
      ? 'Beat Lock on. The galaxies are aligned.'
      : 'Beat Lock off. − and + change 1 BPM.',
  );
};

// ---- Arrangement ---------------------------------------------------------
export function showArranged() {
  el.arrange.setAttribute('aria-pressed', mix.arranged);
  el.arrange.textContent = 'Arrange ' + (mix.arranged ? 'on' : 'off');
}
el.arrange.onclick = () => {
  mix.arranged = !mix.arranged;
  mix.seed ||= newSeed();
  edit(() => {
    const { seed } = mix,
      { bpm, total: beat } = clock;
    engine.form = mix.arranged ? new Form({ seed, bpm, beat, midway: true }) : null;
  });
  showArranged();
  say(
    mix.arranged
      ? 'Arrange on. Planets come and go, with builds and drops.'
      : 'Arrange off. Every planet that is on plays throughout.',
  );
};

// ---- Rows ---------------------------------------------------------------
for (const track of tracks) {
  const own = look(track);
  own.box = make('div', { className: 'track' });
  own.box.style.setProperty('--ink', own.ink);
  own.slider = make('input', {
    type: 'range',
    min: 0,
    max: 100,
    ariaLabel: track.name + ' volume',
    oninput() {
      const level = own.slider.value / 100,
        // Silent galaxies are not scheduled, so crossing zero replans the notes.
        crossesZero = !track.level !== !level;
      if (crossesZero) edit(() => (track.level = level));
      else {
        track.level = level;
        changed();
      }
      engine.setLevel(track);
    },
  });
  own.speaker = make('button', {
    onclick() {
      edit(() => (track.mute = !track.mute));
      showMute(track);
    },
  });
  const tab = make('button', { textContent: track.name, onclick: () => focusTrack(track.index) });
  own.box.append(tab, stepper(track), own.slider, own.speaker);
  el.rack.append(own.box);
  for (const p of track.planets)
    look(p).button = make(
      'button',
      {
        onclick() {
          edit(() => Object.assign(p, { on: !p.on, rests: false }));
          showPlanet(p);
        },
      },
      portrait(p),
      '–',
    );
}
el.ensemble.append(stepper(null));

// ---- Master volume --------------------------------------------------------
// The player and the visualizer each have a slider for it.
export function showVolume(value = el.volume.value) {
  for (const slider of [el.volume, el.showVolume]) {
    slider.value = value;
    fill(slider);
  }
}
export function setVolume(value) {
  engine.setVolume(value / 100);
  showVolume(value);
}
for (const slider of [el.volume, el.showVolume])
  slider.addEventListener('input', () => {
    setVolume(slider.value);
    remember();
  });
