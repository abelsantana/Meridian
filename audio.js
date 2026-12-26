// Synthesis and playback. Every sound starts at an explicit time on the audio clock.
import { HIGH, SNAP, Transport, frac, frequency, heardPlanets, isLucky } from './core.js';
import { HOME, above, follows, moved } from './harmony.js';
import { advances, phrase, pitchesOf } from './movement.js';
import { isDrum, isPitched, lowVoices } from './songs.js';
import { along, stretch } from './steer.js';
import { NoteStore } from './notestore.js';
import { isSynth, synthLength, synthLoad, playSynth } from './waves.js';
// Attack in seconds and partials [frequency ratio, peak gain, decay end]. The synths in
// waves.js are made another way.
const recipes = {
  0: [
    0.014,
    [
      [1, 0.21, 3.8],
      [2.002, 0.052, 1.8],
      [3.01, 0.021, 0.7],
      [0.998, 0.055, 3],
    ],
  ],
  1: [
    0.004,
    [
      [1, 0.32, 1.6],
      [4, 0.115, 0.3],
      [9.2, 0.046, 0.12],
      [2, 0.06, 0.5],
    ],
  ],
  2: [
    0.09,
    [
      [1, 0.18, 5],
      [2, 0.075, 4],
      [3, 0.045, 4],
      [0.5, 0.09, 4],
      [1.004, 0.06, 5],
    ],
  ],
  3: [
    0.125,
    [
      [1, 0.28, 3.1],
      [2, 0.04, 2.4],
      [3, 0.016, 1.3],
    ],
  ],
  4: [
    0.006,
    [
      [1, 0.16, 5.8],
      [2.71, 0.057, 3.8],
      [4.05, 0.024, 2],
      [1.003, 0.06, 5],
    ],
  ],
  5: [
    0.009,
    [
      [0.5, 0.34, 1.95],
      [1, 0.2, 1.45],
      [1.5, 0.078, 0.86],
      [2, 0.045, 0.55],
    ],
  ],
  6: [
    0.005,
    [
      [1, 0.32, 4.5],
      [4, 0.072, 1.35],
      [10, 0.014, 0.24],
      [1.002, 0.05, 3.1],
    ],
  ],
  11: [
    0.009,
    [
      [1, 0.23, 3.5],
      [2, 0.055, 1.35],
      [3.01, 0.043, 0.65],
      [4.003, 0.015, 0.31],
      [1.004, 0.047, 2.8],
    ],
  ],
  12: [
    0.015,
    [
      [1, 0.21, 3.9],
      [0.998, 0.052, 3.3],
      [2.002, 0.079, 2.4],
      [3.006, 0.038, 1.5],
      [4.019, 0.012, 0.59],
    ],
  ],
  13: [
    0.003,
    [
      [1, 0.25, 1.85],
      [2.01, 0.046, 0.35],
      [5.92, 0.058, 0.21],
      [8.7, 0.026, 0.07],
    ],
  ],
  14: [
    0.008,
    [
      [1, 0.19, 3.25],
      [2, 0.106, 2.65],
      [2.997, 0.059, 1.92],
      [2.014, 0.054, 1.64],
      [5.8, 0.018, 0.13],
    ],
  ],
  15: [
    0.004,
    [
      [1, 0.19, 3.6],
      [2, 0.092, 2.6],
      [3, 0.055, 1.58],
      [4, 0.031, 0.91],
      [5, 0.023, 0.69],
      [7, 0.013, 0.21],
    ],
  ],
  16: [
    0.22,
    [
      [1, 0.116, 4.4],
      [0.995, 0.073, 4.1],
      [2.006, 0.056, 3.9],
      [3, 0.043, 3.1],
      [4, 0.027, 2.9],
      [5.01, 0.018, 2.3],
      [7, 0.011, 1.9],
    ],
  ],
  17: [
    0.53,
    [
      [0.5, 0.068, 5.8],
      [1, 0.103, 6.2],
      [1.006, 0.069, 5.9],
      [1.998, 0.053, 5.2],
      [3.002, 0.024, 4.4],
    ],
  ],
  18: [
    0.005,
    [
      [0.5, 0.265, 1.3],
      [1, 0.135, 0.89],
      [1.5, 0.061, 0.36],
      [2, 0.031, 0.2],
      [3, 0.019, 0.1],
    ],
  ],
  19: [
    0.012,
    [
      [0.5, 0.24, 1.12],
      [1, 0.11, 0.72],
      [1.5, 0.077, 0.52],
      [2.5, 0.037, 0.35],
      [3.5, 0.018, 0.29],
    ],
  ],
  25: [
    0.005,
    [
      [1, 0.164, 4.4],
      [1.0017, 0.064, 3.9],
      [2.001, 0.098, 2.85],
      [3.004, 0.061, 2.1],
      [4.011, 0.038, 1.19],
      [5.021, 0.03, 0.61],
      [6.037, 0.023, 0.28],
      [8.09, 0.018, 0.093],
    ],
  ],
  26: [
    0.002,
    [
      [1, 0.235, 0.64],
      [2.997, 0.118, 0.19],
      [5.97, 0.059, 0.097],
      [9.41, 0.028, 0.051],
    ],
  ],
};
// Seconds scheduled ahead. Hidden pages wake rarely, so they need a longer runway.
const AHEAD = 0.3,
  AHEAD_HIDDEN = 6,
  TICK = 50,
  TICK_HIDDEN = 1000,
  LEAD = 0.06,
  IDLE = 9000;
// Cues this close, in beats, are one.
const TOGETHER = 0.01;

// Straight below 0.8, then rounds peaks off below full scale.
function ceiling(ctx) {
  const input = ctx.createGain(),
    shape = ctx.createWaveShaper(),
    curve = new Float32Array(16385);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / 8192 - 1) * 4,
      a = Math.abs(x);
    curve[i] = a <= 0.8 ? x : Math.sign(x) * (0.8 + 0.17 * Math.tanh((a - 0.8) / 0.17));
  }
  input.gain.value = 0.25;
  shape.curve = curve;
  input.connect(shape);
  return [input, shape];
}
// A worker's timer keeps its pace when the page is in the background.
// If the worker fails, a plain timer takes over at the same pace.
function ticker(fn) {
  let timer,
    worker,
    pace = 0;
  const set = ms => {
    pace = ms;
    clearInterval(timer);
    if (worker) worker.postMessage(ms);
    else if (ms) timer = setInterval(fn, ms);
  };
  try {
    const url = URL.createObjectURL(
      new Blob([
        'let t;onmessage=e=>{clearInterval(t);if(e.data)t=setInterval(()=>postMessage(0),e.data)}',
      ]),
    );
    worker = new Worker(url);
    URL.revokeObjectURL(url);
    worker.onmessage = fn;
    worker.onerror = () => {
      worker?.terminate();
      worker = null;
      set(pace);
    };
  } catch {}
  return set;
}

// Starts a source and counts it among a note's.
function begin(n, source, start, end, ...at) {
  end = Math.min(end, n.until ?? end);
  if (end <= start) return;
  source.start(start, ...at);
  source.stop(end);
  n.sources.push(source);
  n.end = Math.max(n.end, end);
}
// A pitched note, made live. Tremolo rates and depths belong to the vibraphone and Rhodes.
const tremolos = { 6: [5.3, 0.23], 11: [3.7, 0.13] };
// Basses that start a little sharp and settle.
const slides = { 18: 1.042, 19: 1.13 };
function tone(ctx, n, voice, base, at, scale) {
  if (isSynth(voice))
    return playSynth(ctx, voice, base, at, scale, n.into ?? n.out, (...source) =>
      begin(n, ...source),
    );
  const [attack, partials] = recipes[voice];
  let into = n.into ?? n.out;
  if (tremolos[voice]) {
    const [rate, amount] = tremolos[voice],
      lfo = ctx.createOscillator(),
      depth = ctx.createGain(),
      tremolo = (into = ctx.createGain());
    lfo.frequency.value = rate;
    depth.gain.value = amount;
    tremolo.gain.value = 1 - depth.gain.value;
    lfo.connect(depth).connect(tremolo.gain);
    tremolo.connect(n.into ?? n.out);
    begin(n, lfo, at, at + 4.6);
  }
  for (const [ratio, level, len] of partials) {
    const freq = base * ratio;
    if (freq >= ctx.sampleRate * 0.47) continue;
    const o = ctx.createOscillator(),
      g = ctx.createGain();
    o.frequency.value = freq;
    if (slides[voice]) {
      o.frequency.setValueAtTime(freq * slides[voice], at);
      o.frequency.exponentialRampToValueAtTime(freq, at + 0.047);
    }
    g.gain.value = 0;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(level * scale, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g).connect(into);
    begin(n, o, at, at + len);
  }
}

// ---- Stored notes ---------------------------------------------------------
// Above this many oscillators sounding on average, notes are prepared ahead and replayed.
const BUSY = 120;
const lengthOf = voice =>
  isSynth(voice) ? synthLength(voice) : Math.max(...recipes[voice][1].map(([, , len]) => len));
const oscillatorSeconds = voice =>
  isSynth(voice) ? synthLoad(voice) : recipes[voice][1].reduce((sum, [, , len]) => sum + len, 0);
// Arpeggios play softer, which also changes how a note fades, so they are kept apart.
const ARPEGGIO = 0.56;
const softness = steps => (steps.flatMap(step => step.pitches).length > 1 ? ARPEGGIO : 1);
// What a crossing plays. Drums have no arpeggio and no octaves.
const stepsOf = (p, i, dice, n, over) =>
  isDrum(p.voice) ? [{ at: 0, shift: 0, pitches: [p.n] }] : phrase(p, i, dice, n, over);
// The most often that a daring song lets a planet slip onto a wrong note.
const SLIPS = 0.14;
// How quickly a note fades when it is let go: short ones, and ones that make way for the next.
const LET_GO = 0.03,
  MAKE_WAY = 0.12;
// A tap plays no more than this many seconds of an arpeggio.
const TASTE = 3;
const keyOf = (voice, pitch, scale) => voice + ':' + pitch + ':' + scale;
const samplesOf = ({ voice }, rate) => Math.ceil(lengthOf(voice) * rate);
async function renderNote(note, rate) {
  const ctx = new OfflineAudioContext(1, samplesOf(note, rate), rate);
  tone(
    ctx,
    { out: ctx.destination, sources: [], end: 0 },
    note.voice,
    frequency(note.pitch),
    0,
    note.scale,
  );
  return ctx.startRendering();
}

// How long the audio clock is watched before its speed is judged, in ms.
const MEASURE = 5000;
// The echo behind every pitched note: seconds, share fed back, and Hz.
const ECHO = { delay: 0.39, feedback: 0.29, cutoff: 1450 };
// Seconds the orbits take to come to rest after a pause.
export const COAST = 3;
// Beats that a planet takes to glide to its new path after a change.
const GLIDE = 1.5;
export class Engine {
  // `ctx` may be an offline context for rendering. `random` makes performances repeatable.
  constructor(tracks, { onstate = () => {}, random = Math.random, ctx = null, volume = 0.6 } = {}) {
    Object.assign(this, {
      tracks,
      onstate,
      random,
      volume,
      ctx: null,
      fixed: ctx,
      clock: new Transport(tracks),
      // Which planets play when, for a song that is arranged. See form.js.
      form: null,
      // The chords that a song moves through, or null. See harmony.js.
      harmony: null,
      daring: 0,
      // Drops and held breaths are planned up to here.
      planned: 0,
      // Where the picture's planets are headed, and the cues they were steered by in each bar.
      paths: new Map(),
      calls: new Map(),
      // How far a planet still has to glide after a change.
      slips: new Map(),
      wanted: false,
      live: false,
      broken: false,
      coast: null,
      // Each galaxy's volume and echo, while audio is open.
      channels: new Map(),
      notes: [],
      hits: [],
      log: [],
      element: false,
      began: 0,
      lag: 0,
      slowest: 1,
      slow: false,
    });
  }
  note(text) {
    this.log.push([Date.now(), text]);
    if (this.log.length > 300) this.log.shift();
  }
  get status() {
    return !this.wanted ? 'paused' : this.live ? 'playing' : 'waiting';
  }
  now() {
    if (this.live) return this.ctx.currentTime;
    return this.coast ? this.coast.from + (COAST / 3) * (1 - this.slowing ** 3) : this.clock.t0;
  }
  // How long sound takes to leave the speakers, as far as the browser knows. AirPlay can hold it
  // for about two seconds.
  delay() {
    const { ctx } = this,
      { contextTime, performanceTime } = ctx.getOutputTimestamp?.() ?? {},
      heard = contextTime + (performance.now() - performanceTime) / 1000,
      behind = performanceTime > 0 ? ctx.currentTime - heard : 0;
    return Math.min(4, Math.max(0, ctx.outputLatency || 0, behind || 0));
  }
  // The moment being heard, which the picture shows. A new song waits at its start for the sound.
  shown() {
    return this.live
      ? Math.max(this.began, this.ctx.currentTime - this.lag)
      : this.now() - this.lag * this.slowing;
  }
  // After a pause the orbits glide to rest: 1 as they start to slow, 0 once they are still.
  get slowing() {
    return this.coast ? Math.max(0, 1 - (performance.now() - this.coast.wall) / 1000 / COAST) : 0;
  }
  settle() {
    if (this.coast) this.clock.settle(this.now());
  }
  pos(p) {
    return this.clock.at(p, this.now());
  }
  open() {
    if (this.ctx) return;
    // Ask iOS to treat Meridian as a music player, before the context exists.
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
    } catch {}
    const ctx = (this.ctx = this.fixed ?? new (window.AudioContext || window.webkitAudioContext)());
    this.master = ctx.createGain();
    this.master.gain.value = this.volume;
    const [input, out] = ceiling(ctx);
    this.master.connect(ctx.createDynamicsCompressor()).connect(input);
    if (this.element && ctx.createMediaStreamDestination) {
      const sink = ctx.createMediaStreamDestination();
      out.connect(sink);
      this.player = new Audio();
      this.player.srcObject = sink.stream;
      // A phone call or a disconnected headphone can pause the element while the context runs on.
      this.player.onpause = this.player.onplay = () => this.wanted && this.sync();
    } else out.connect(ctx.destination);
    for (const track of this.tracks) {
      const bus = ctx.createGain(),
        echo = ctx.createDelay(),
        back = ctx.createGain(),
        filter = ctx.createBiquadFilter();
      bus.gain.value = track.mute ? 0 : track.level;
      bus.connect(this.master);
      echo.delayTime.value = ECHO.delay;
      back.gain.value = ECHO.feedback;
      filter.frequency.value = ECHO.cutoff;
      echo.connect(filter).connect(back);
      back.connect(echo);
      back.connect(bus);
      this.channels.set(track, { bus, echo });
    }
    this.store = new NoteStore(
      note => renderNote(note, ctx.sampleRate),
      note => samplesOf(note, ctx.sampleRate),
    );
    this.noise = ctx.createBuffer(1, 2 * ctx.sampleRate, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = 2 * Math.random() - 1;
    this.ticker ??= ticker(() => this.tick());
    ctx.onstatechange = () => {
      if (ctx === this.ctx) {
        this.note('audio ' + ctx.state);
        this.sync();
      }
    };
    this.note('audio opened at ' + ctx.sampleRate + ' Hz');
  }
  // Must be called from a tap the first time, and to recover on iPhone.
  wake() {
    clearTimeout(this.idle);
    this.open();
    this.ctx.resume?.()?.catch?.(() => {});
    this.player?.play().catch(() => this.note('media element refused to play'));
  }
  start() {
    if (this.broken) this.close();
    this.broken = false;
    this.wanted = true;
    this.wake();
    this.sync();
    if (!this.live) {
      clearTimeout(this.check);
      this.check = setTimeout(() => {
        if (this.wanted && !this.live) {
          this.note('audio did not resume');
          this.watch();
        }
      }, 1200);
    }
  }
  stop() {
    const moving = this.live;
    this.wanted = false;
    this.sync();
    if (moving && !this.live && !document.hidden) {
      this.coast = { wall: performance.now(), from: this.clock.t0 };
      this.onstate(this.status);
    }
    this.rest();
  }
  // Once the last notes have faded, release the audio hardware.
  rest() {
    clearTimeout(this.idle);
    this.idle = setTimeout(() => {
      if (!this.wanted) {
        this.notes = [];
        this.store?.want(new Map());
        this.ctx?.suspend?.().catch(() => {});
        this.player?.pause();
      }
    }, IDLE);
  }
  close() {
    const old = this.ctx;
    this.halt();
    this.ctx = null;
    this.player?.pause();
    this.player = null;
    this.notes = [];
    this.store?.want(new Map());
    old?.close?.().catch(() => {});
    this.note('audio rebuilt');
  }
  // Runs the transport only while audio is wanted and really running.
  sync() {
    const run =
      this.wanted && !this.broken && this.ctx?.state === 'running' && !this.player?.paused;
    if (run && !this.live) {
      this.settle();
      this.coast = null;
      this.clock.t0 = this.began = this.ctx.currentTime + LEAD;
      this.clock.last = -1;
      this.seen = null;
      this.span = null;
      this.live = true;
      this.broken = false;
      this.note('playing');
      this.prepare();
      this.pace();
    } else if (!run) this.halt();
    this.onstate(this.status);
  }
  halt() {
    if (!this.live) return;
    const t = this.ctx.currentTime;
    this.clock.resync(t);
    this.live = false;
    this.cancel(t, n => n.start > t);
    this.rewind(t);
    this.hits = [];
    this.ticker?.(0);
    this.note(this.wanted ? 'interrupted' : 'paused');
  }
  pace() {
    if (!this.live) return;
    this.ticker(document.hidden ? TICK_HIDDEN : TICK);
    this.tick();
  }
  // Compares the audio clock with real time every few seconds. A device that cannot make sound
  // fast enough falls behind while everything else looks normal.
  measure(t, wall) {
    const from = (this.span ??= { t, wall, last: wall }),
      gap = wall - from.last;
    from.last = wall;
    if (gap > MEASURE / 2) {
      this.span = null;
      return;
    }
    if (wall - from.wall < MEASURE) return;
    const speed = ((t - from.t) / (wall - from.wall)) * 1000,
      slow = speed < 0.9;
    this.span = null;
    this.slowest = Math.min(this.slowest, speed);
    if (slow !== this.slow)
      this.note(
        slow
          ? 'audio fell behind, at ' + Math.round(speed * 100) + '% of real time'
          : 'audio caught up',
      );
    this.slow = slow;
  }
  // Siri, for one, can take the sound without saying so, or give it back. While music is wanted,
  // keep looking once a second, and play on from the same place when the clock moves again.
  watch() {
    this.broken = true;
    this.stuck = this.ctx.currentTime;
    this.ticker(TICK_HIDDEN);
  }
  recheck() {
    if (!this.wanted || !this.broken) return this.ticker?.(0);
    const { currentTime, state } = this.ctx,
      moved = currentTime - this.stuck;
    this.stuck = currentTime;
    if (state !== 'running' || moved < 0.5) return;
    this.note('audio is back');
    this.broken = false;
    this.sync();
  }
  // Asks a stuck context to start again. Used when someone returns to the page.
  nudge() {
    this.note('restarting audio');
    const { ctx } = this;
    ctx
      .suspend()
      .then(() => ctx.resume())
      .catch(() => {});
  }
  tick() {
    if (!this.live) return this.recheck();
    const t = this.ctx.currentTime,
      wall = performance.now(),
      seen = this.seen;
    this.measure(t, wall);
    // Small changes are only the clocks' own unevenness.
    const delay = this.delay();
    if (Math.abs(delay - this.lag) > 0.04) this.lag = delay;
    if (!seen || t !== seen.t) {
      if (seen && wall - seen.wall > 5000)
        this.note(
          'woke after ' +
            ((wall - seen.wall) / 1000).toFixed(1) +
            ' s, audio moved ' +
            (t - seen.t).toFixed(1) +
            ' s',
        );
      this.seen = { t, wall };
    } else if (!seen.still) seen.still = wall;
    else if (wall - seen.still > 1500) {
      // The context claims to run but its clock has stopped.
      this.note('audio clock stopped');
      this.halt();
      this.watch();
      this.onstate(this.status);
      return;
    }
    const missed = this.clock.skipped;
    this.schedule(t, t + (document.hidden ? AHEAD_HIDDEN : AHEAD));
    if (this.clock.skipped > missed)
      this.note(this.clock.skipped - missed + ' hits skipped after a stall');
    this.notes = this.notes.filter(n => n.end > t);
    while (this.hits[0]?.t < t - 1 - this.lag) this.hits.shift();
  }
  // Whether a planet that is on, or called in, plays at a time. Hit chance comes after.
  playing(p, t) {
    return this.form ? this.form.includes(p, this.clock.beatAt(t)) : p.on;
  }
  isHeard(p, t) {
    return p.level > 0 && !p.track.mute && p.track.level > 0 && this.playing(p, t);
  }
  // A planet's `runs` are the crossings it is playing or about to play. Notes are planned a
  // little ahead from the orbit itself, so an arpeggio follows the tempo and survives a pause.
  schedule(now, until) {
    for (const h of this.clock.crossings(now, until, this.random)) {
      const { p, i, r, t } = h;
      if (!isLucky(p, () => r) || !this.isHeard(p, t)) continue;
      // Its last arpeggio gives way, even if it has more to play.
      this.unfold(p, now, t - SNAP);
      if (advances(p)) this.letGo(p, t);
      const begun = p.runs.findLastIndex(run => run.t <= now);
      p.runs = [...p.runs.slice(Math.max(0, begun)), { i, r, t, played: [] }];
    }
    for (const p of this.clock.planets) this.unfold(p, now, until);
    if (this.form || this.harmony) this.shape(Math.max(now, this.planned), until);
    this.hits.sort((a, b) => a.t - b.t);
  }
  // What belongs to the whole song in a span of beats, from just after `from` up to `to`: held
  // breaths, parts that open together, new chords and answers. Each says whose notes make way, and
  // who plays. They are in order, and what falls on one beat is one cue, so nobody plays twice.
  cuesIn(from, to) {
    const { clock, form, harmony } = this,
      { planets } = clock,
      movers = harmony && !harmony.blur ? planets.filter(follows) : [],
      heard = (list, beat) =>
        list.filter(p => p.chance > 0 && this.isHeard(p, clock.timeOf(beat))),
      cues = [];
    for (const { beat, strikes } of form?.moments(from, to) ?? [])
      // The build's chord makes way, wherever in the bar the drop lands.
      if (strikes)
        cues.push({ beat, yields: movers, plays: heard(form.strikers(strikes, beat), beat) });
      else cues.push({ beat, yields: planets, plays: [] });
    for (const beat of harmony?.changes(from, to, form) ?? []) {
      // The lowest and the highest say where the harmony went, and pads are there for this.
      const chord = heard(planets.filter(follows), beat).sort((a, b) => a.n - b.n);
      const says = [chord[0], chord.at(-1), ...chord.filter(p => form?.isSwell(p))];
      cues.push({ beat, yields: movers, plays: [...new Set(says)] });
    }
    for (const { beat, p } of form?.answersIn(from, to) ?? [])
      if (p.level > 0 && p.chance > 0 && !p.track.mute && p.track.level > 0)
        cues.push({ beat, yields: [], plays: [p], always: true });
    for (const { beat, p } of form?.extrasIn(from, to) ?? [])
      if (heard([p], beat).length)
        cues.push({ beat, yields: [], plays: [p], always: true });
    const merged = [];
    for (const cue of cues.sort((a, b) => a.beat - b.beat)) {
      const plays = cue.plays.filter(p => p && this.needsCue(p, cue)),
        last = merged.at(-1);
      if (last && cue.beat - last.beat < TOGETHER) {
        last.yields = [...new Set([...last.yields, ...cue.yields])];
        last.plays = [...new Set([...last.plays, ...plays])];
      } else merged.push({ beat: cue.beat, yields: cue.yields, plays });
    }
    return merged;
  }
  // One that is about to cross needs no help, unless its own crossings are silent.
  needsCue(p, { beat, always }) {
    const t = this.clock.timeOf(beat),
      turns = this.clock.seen(p, t),
      wait = (Math.ceil(turns - 1e-6) - turns) / this.clock.speed(p);
    return !p.held && (always || wait >= 30 / this.clock.bpm);
  }
  shape(from, until) {
    const { clock } = this;
    if (until <= from) return;
    this.planned = until;
    for (const { beat, yields, plays } of this.cuesIn(clock.beatAt(from), clock.beatAt(until))) {
      const t = clock.timeOf(beat);
      for (const p of yields) this.letGo(p, t);
      for (const p of plays) this.strike(p, t);
    }
  }
  // ---- What the picture shows ---
  // Where a planet is seen, in turns. It is on the meridian for every note it is cued to play.
  whereabouts(p, t) {
    const beat = this.clock.beatAt(t),
      slip = this.slips.get(p),
      left = slip ? Math.max(0, 1 - Math.max(0, beat - slip.beat) / GLIDE) : 0;
    return this.steered(p, t, beat) + (left ? slip.by * left * left : 0);
  }
  steered(p, t, beat) {
    const { clock } = this,
      natural = clock.seen(p, t);
    if (p.held || !(this.form || this.harmony)) return natural;
    let path = this.paths.get(p);
    if (!path || beat < path.from || beat >= path.to) {
      const cycle = (p.period * p.track.den) / p.track.num,
        last = beat - frac(natural) * cycle;
      path = stretch(beat, {
        last,
        cycle,
        bpm: clock.bpm,
        calls: this.callsFor(p, last - 2 * cycle, last + 3 * cycle),
        silent: at => !this.isHeard(p, clock.timeOf(at)),
      });
      this.paths.set(p, path);
    }
    return path.natural ? natural : along(path, beat);
  }
  // The beats in a span when a planet is cued. Each bar is worked out once.
  callsFor(p, from, to) {
    const beats = [];
    for (let bar = Math.max(-1, Math.floor(from / 4)); bar * 4 < to; bar++) {
      if (!this.calls.has(bar)) this.calls.set(bar, this.cuesIn(bar * 4, bar * 4 + 4));
      for (const { beat, plays } of this.calls.get(bar))
        if (plays.includes(p) && beat >= from && beat <= to) beats.push(beat);
    }
    return beats;
  }
  // Forgets where planets were headed, once the music has changed.
  resteer() {
    this.paths = new Map();
    this.calls = new Map();
  }
  // Runs a change, after which planets glide from where they were seen to their new paths.
  gliding(change) {
    const t = this.shown(),
      before = new Map(this.clock.planets.map(p => [p, this.whereabouts(p, t)])),
      result = change();
    this.resteer();
    this.slips = new Map();
    const beat = this.clock.beatAt(t);
    for (const p of this.clock.planets) {
      if (!before.has(p) || p.held) continue;
      const by = frac(before.get(p) - this.steered(p, t, beat) + 0.5) - 0.5;
      if (Math.abs(by) > 1e-6) this.slips.set(p, { by, beat });
    }
    return result;
  }
  // Plays a planet at a time. `whereabouts` brings it to the meridian for that.
  strike(p, t) {
    if (p.held || p.struck === t) return;
    p.struck = t;
    const steps = this.phraseAt(p, Math.floor(this.clock.at(p, t)), 0.5, t),
      [{ shift, pitches }] = steps;
    this.letGo(p, t);
    this.ring(p, t, t, steps[0], softness(steps));
    this.hits.push({ p, t, first: true, shift, pitches });
  }
  // A planet's note at a time, after the chords and the riff's surprises have moved it.
  noteAt(p, t) {
    const beat = this.clock.beatAt(t),
      n = this.harmony ? this.harmony.noteOf(p, beat, this.form) : p.n,
      go = (n, by) =>
        by?.octave && n + by.octave <= HIGH
          ? n + by.octave
          : by?.move
            ? moved(n, by.move, p.track)
            : n;
    return this.form ? go(go(n, this.form.bendOf(p, beat)), this.form.twistOf(p, beat)) : n;
  }
  phraseAt(p, i, dice, t) {
    const over = this.harmony?.over(p, this.clock.beatAt(t), this.form);
    return stepsOf(p, i, dice, this.noteAt(p, t), over);
  }
  // What a crossing plays, with a wrong note now and then. Half of them find the right one a
  // moment later. The riff is spared, since its surprises are planned, and so are the chords and
  // the bass, whose notes last too long to be wrong in passing.
  stepsAt(p, { i, r, t }) {
    const steps = this.phraseAt(p, i, r, t),
      slip = frac(r * 7919.3);
    if (steps.length > 1 || isDrum(p.voice) || slip >= this.daring * SLIPS) return steps;
    if (follows(p) || this.form?.isLead(p)) return steps;
    const [right] = steps,
      off = frac(r * 104729.7) < 0.5 ? 1 : -1,
      wrong = { ...right, pitches: right.pitches.map(n => n + off) };
    return frac(r * 1299.7) < 0.5 ? [wrong] : [wrong, { ...right, at: 1 }];
  }
  // Plays the notes of a planet's latest crossing that fall due by `until`.
  unfold(p, now, until) {
    const { clock } = this,
      run = p.runs.at(-1);
    if (!run || p.held) return;
    const earliest = Math.max(now, clock.t0) - SNAP,
      steps = this.stepsAt(p, run);
    for (let [k, step] of steps.entries()) {
      if (step.at <= (run.played.at(-1)?.at ?? -1)) continue;
      const first = step.at === 0,
        t = first ? run.t : clock.when(p, run.i + step.at / (4 * p.period));
      if (t > until) return;
      run.played.push({ at: step.at, t });
      // Notes that passed in silence, such as while the orbits came to rest, are over.
      if (t < earliest || !this.isHeard(p, t)) continue;
      // A long arpeggio can reach into the next chord.
      if (!first && steps.length > 2) step = this.phraseAt(p, run.i, run.r, t)[k];
      this.ring(p, t, run.t, step, softness(steps));
      this.hits.push({ p, t, first, shift: step.shift, pitches: step.pitches });
    }
  }
  // Forgets every note after t, so that it can be planned again.
  rewind(t) {
    for (const p of this.clock.planets) if (p.struck > t) p.struck = 0;
    this.planned = Math.min(this.planned, t);
    for (const p of this.clock.planets) {
      p.runs = p.runs.filter(run => run.t <= t);
      for (const run of p.runs) run.played = run.played.filter(note => note.t <= t);
    }
  }
  // Applies a musical change at once: hits not yet due are withdrawn and planned again
  // with the same chance results. The rest of an arpeggio is planned again too.
  edit(change) {
    if (this.live) {
      const t = this.ctx.currentTime;
      this.cancel(t, n => n.hit && n.start > t);
      this.hits = this.hits.filter(h => h.t <= t);
      this.rewind(t);
      this.clock.resync(t);
    } else this.settle();
    const result = this.gliding(() => {
      const result = change();
      this.prepare();
      return result;
    });
    if (this.live) this.tick();
    return result;
  }
  // Replaces the whole arrangement, fading what is still ringing.
  replace(change) {
    if (this.ctx) {
      const t = this.ctx.currentTime;
      this.cancel(t, () => true, 0.05);
    }
    this.hits = [];
    this.planned = 0;
    this.coast = null;
    const live = this.live;
    this.live = false;
    change();
    this.clock.reset();
    this.resteer();
    this.slips = new Map();
    this.clock.t0 = this.began = live ? this.ctx.currentTime + LEAD : 0;
    this.live = live;
    this.prepare();
    if (live) this.tick();
  }
  cancel(t, which, fade = 0.006) {
    this.notes = this.notes.filter(n => {
      if (!which(n)) return true;
      n.out.gain.setTargetAtTime(0, t, fade);
      for (const s of n.sources) s.stop(t + fade * 8);
      return false;
    });
  }
  setLevel(track) {
    if (this.ctx)
      this.channels
        .get(track)
        .bus.gain.setTargetAtTime(track.mute ? 0 : track.level, this.ctx.currentTime, 0.01);
  }
  // Changes a planet's volume, including notes already sounding.
  setPlanet(p, v) {
    p.level = v;
    if (this.ctx)
      for (const n of this.notes)
        if (n.p === p) n.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.01);
  }
  setVolume(v) {
    this.volume = v;
    if (this.ctx) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02);
  }
  preview(p) {
    this.wake();
    const t = this.ctx.currentTime + 0.01,
      over = this.harmony && follows(p) ? above(p, HOME) : null,
      steps = stepsOf(p, 0, 0, p.n, over);
    this.cancel(t, n => n.p === p && !n.hit);
    for (const step of steps) {
      const wait = step.at * this.sixteenth(p),
        // The written note, whatever the octave pattern is about to do.
        pitches = step.pitches.map(pitch => pitch - step.shift);
      if (wait <= TASTE) this.ring(p, t + wait, 0, { ...step, pitches }, softness(steps));
    }
    if (!this.wanted) this.rest();
  }

  sixteenth(p) {
    return 15 / this.clock.rate(p.track);
  }
  // One step of a planet's phrase. `hit` is when its crossing was, or 0 for a preview.
  ring(p, t, hit, step, scale) {
    const drum = isDrum(p.voice),
      { bus, echo } = this.channels.get(p.track);
    for (const pitch of step.pitches) {
      const out = this.ctx.createGain(),
        n = { p, hit, start: t, end: t, out, sources: [] };
      out.gain.value = p.level;
      out.connect(bus);
      if (drum) this.drum(n, p, t);
      else {
        if (!lowVoices.includes(p.voice)) out.connect(echo);
        if (step.length) this.fade(n, t + step.length * this.sixteenth(p), LET_GO);
        this.pitched(n, p.voice, pitch, t, scale);
      }
      this.notes.push(n);
    }
  }
  // Ends a note early. Its fade is apart from `out`, which follows the planet's volume.
  fade(n, t, time) {
    n.into = this.ctx.createGain();
    n.into.gain.setTargetAtTime(0, t, time);
    n.into.connect(n.out);
    n.until = t + time * 8;
  }
  // The notes a planet still holds make way for its next one, each of them once.
  letGo(p, t) {
    const gone = t + MAKE_WAY * 8;
    for (const n of this.notes) {
      if (n.p !== p || !n.hit || n.start >= t || n.end <= gone) continue;
      n.out.gain.setTargetAtTime(0, t, MAKE_WAY);
      for (const source of n.sources) source.stop(gone);
      n.end = gone;
    }
  }
  pitched(n, voice, pitch, start, scale) {
    const { ctx } = this,
      stored = this.store.get(keyOf(voice, pitch, scale));
    if (!stored) return tone(ctx, n, voice, frequency(pitch), start, scale);
    const source = ctx.createBufferSource();
    source.buffer = stored;
    source.connect(n.into ?? n.out);
    // On a whole sample, so that it is copied exactly.
    const at = Math.round(start * ctx.sampleRate) / ctx.sampleRate;
    begin(n, source, at, at + stored.duration);
  }
  // Decides from the arrangement itself whether it is too busy to make every note live, and
  // if so has its notes prepared, busiest planets first.
  prepare() {
    this.form?.follow(this.tracks, this.clock);
    if (!this.live || this.fixed) return;
    const planets = this.tracks
      .flatMap(heardPlanets)
      .filter(isPitched)
      .map(p => {
        const steps = stepsOf(p),
          sounds = steps.flatMap(step => step.pitches).length,
          perSecond = (this.clock.rate(p.track) / 60 / p.period) * (p.chance / 100) * sounds;
        return { p, scale: softness(steps), load: perSecond * oscillatorSeconds(p.voice) };
      })
      .sort((a, b) => b.load - a.load);
    const notes = new Map();
    if (planets.reduce((sum, { load }) => sum + load, 0) > BUSY)
      for (const { p, scale } of planets)
        for (const pitch of this.harmony?.placesOf(p).flatMap(place => pitchesOf(p, ...place)) ??
          pitchesOf(p))
          notes.set(keyOf(p.voice, pitch, scale), { voice: p.voice, pitch, scale });
    this.store.want(notes);
  }
  drum(n, p, t) {
    const { ctx } = this,
      type = p.voice,
      limit = ctx.sampleRate * 0.45;
    const hit = (source, peak, len, start = t, ...at) => {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(peak, start + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, start + len);
      (source.filter ?? source).connect(g).connect(n.out);
      begin(n, source, start, start + len, ...at);
    };
    const noise = (kind, hz, q) => {
      const s = ctx.createBufferSource(),
        f = (s.filter = ctx.createBiquadFilter());
      s.buffer = this.noise;
      f.type = kind;
      f.frequency.value = Math.min(limit, hz);
      f.Q.value = q;
      s.connect(f);
      return s;
    };
    if (type >= 20) {
      const pitch = 2 ** ((p.n - 54) / 60);
      const tone = (hz, amp, len) => {
        const o = ctx.createOscillator();
        o.frequency.value = Math.min(limit, hz * pitch);
        hit(o, amp, len);
      };
      const burst = (delay, hz, q, amp, len) =>
        hit(noise('bandpass', hz * pitch, q), amp, len, t + delay, Math.random() * 0.6);
      switch (type) {
        case 20:
          tone(586, 0.245, 0.18);
          tone(984, 0.125, 0.115);
          tone(1538, 0.047, 0.056);
          break;
        case 21:
          tone(444, 0.16, 0.072);
          tone(1610, 0.118, 0.065);
          burst(0, 2600, 1, 0.24, 0.051);
          break;
        case 22:
          burst(0, 5200, 1.6, 0.125, 0.1);
          burst(0.024, 7700, 1.1, 0.1, 0.14);
          break;
        case 23:
          for (const d of [0, 0.012, 0.026]) burst(d, 1190, 0.76, 0.4, 0.042);
          burst(0.039, 1450, 0.65, 0.31, 0.32);
          break;
        case 24:
          for (const hz of [662, 1031, 1774, 2401, 3176, 4681]) tone(hz, 0.027, 0.65 + hz / 5200);
          burst(0, 6900, 1, 0.085, 1.28);
      }
      return;
    }
    if (type !== 9) {
      const o = ctx.createOscillator(),
        f = [52, 185, 0, 104][type - 7] * 2 ** ((p.n - 54) / 48);
      o.frequency.setValueAtTime(f * (type === 7 ? 3.6 : 1.6), t);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.065);
      hit(o, type === 7 ? 0.62 : 0.32, type === 8 ? 0.19 : 0.62);
    }
    if (type === 8 || type === 9)
      hit(
        noise(
          type === 9 ? 'highpass' : 'bandpass',
          (type === 9 ? 6800 : 2100) * 2 ** ((p.n - 54) / 72),
          1,
        ),
        type === 9 ? 0.16 : 0.4,
        type === 9 ? 0.12 : 0.29,
      );
  }
}
