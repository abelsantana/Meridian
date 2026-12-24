import test from 'node:test';
import assert from 'node:assert/strict';
import { Transport, loopBeats, frac, ratios, ratioOf } from '../core.js';
import { composeSong } from '../compose.js';
import { classic, seeded, toTracks } from './helpers.mjs';
function start(song = classic(0)) {
  const tracks = toTracks(song),
    t = new Transport(tracks);
  t.bpm = song.bpm;
  t.reset();
  return { t, tracks };
}
const gcd = (a, b) => (b ? gcd(b, a % b) : a);

test('loop length matches exact fractions for independent tempos', () => {
  const random = seeded(2),
    int = (a, b) => a + Math.floor(random() * (b - a + 1));
  for (let k = 0; k < 3000; k++) {
    const tracks = toTracks(composeSong(random));
    for (const tr of tracks) {
      tr.num = int(10, 320);
      tr.den = int(40, 160);
    }
    // Independent check: the loop is the smallest time in which every orbit count is whole.
    const beats = loopBeats(tracks),
      turns = tracks.flatMap(tr => tr.planets.map(p => (beats * tr.num) / (tr.den * p.period)));
    for (const x of turns) assert.ok(Math.abs(x - Math.round(x)) < 1e-6 * Math.max(1, x));
    assert.equal(turns.map(x => BigInt(Math.round(x))).reduce(gcd), 1n);
  }
});
test('known loop lengths', () => {
  const minutes = (i, nums) => {
    const { t, tracks } = start(classic(i));
    nums?.forEach((n, j) => {
      tracks[j].num = n;
      tracks[j].den = 78;
    });
    t.newLoop();
    return Math.ceil(t.remaining(0));
  };
  assert.equal(minutes(0), 185);
  assert.equal(minutes(1), 1626);
  assert.equal(minutes(2), 127);
  assert.equal(minutes(0, [79, 78, 78]), 7200);
  assert.equal(minutes(0, [79, 77, 78]), 14400);
});
test('galaxy ratios survive ensemble changes, and limits name the galaxy', () => {
  const { t, tracks } = start();
  t.step(tracks[0], 1);
  t.step(tracks[1], -1);
  const before = tracks.map(x => [x.num, x.den]);
  for (let i = 0; i < 20; i++) assert.equal(t.step(null, 1), null);
  assert.deepEqual(
    tracks.map(x => [x.num, x.den]),
    before,
  );
  assert.equal(t.bpm, 98);
  while (t.step(tracks[2], 1) === null);
  assert.equal(t.rate(tracks[2]), 320);
  assert.deepEqual(t.step(null, 1), [tracks[2]]);
  assert.equal(t.bpm, 98);
});
test('crossing times are exact and shared by simultaneous planets for an hour', () => {
  for (let i = 0; i < 3; i++) {
    const { t } = start(classic(i)),
      origin = new Map(t.planets.map(p => [p, p.pos])),
      groups = new Map();
    for (let now = 0; now < 3600; now += 0.05)
      for (const h of t.crossings(now, now + 0.3)) {
        const beat = (h.i - origin.get(h.p)) * h.p.period,
          ideal = (beat * 60) / t.bpm;
        assert.ok(Math.abs(h.t - ideal) < 2e-6);
        const key = beat.toFixed(5);
        (groups.get(key) ?? groups.set(key, new Set()).get(key)).add(h.t);
      }
    for (const times of groups.values()) assert.equal(times.size, 1);
    assert.equal(t.skipped, 0);
  }
});
test('irregular wake-ups inside the look-ahead change nothing', () => {
  const run = gaps => {
    const { t } = start(),
      out = [];
    for (let now = 0, k = 0; now < 60; now += gaps[k++ % gaps.length])
      for (const h of t.crossings(now, now + 0.3, () => 0.5))
        if (h.t < 59)
          out.push(h.p.track.index + ':' + h.p.index + ':' + h.i + ':' + h.t.toFixed(6));
    return out.sort();
  };
  assert.deepEqual(run([0.05]), run([0.016, 0.29, 0.002, 0.21, 0.1]));
});
test('a long stall skips missed hits without a burst', () => {
  const { t } = start();
  t.crossings(0, 0.3);
  const after = t.crossings(30, 30.3);
  assert.ok(t.skipped > 50);
  for (const h of after) assert.ok(h.t >= 30 && h.t <= 30.3);
  assert.equal(new Set(after.map(h => h.p)).size, after.length);
});
test('each crossing is decided once, even when edits replan it', () => {
  const { t } = start(),
    random = seeded(4),
    dice = new Map();
  for (let now = 0; now < 40; now += 0.05) {
    for (const h of t.crossings(now, now + 0.3, random)) {
      const key = h.p.track.index + ':' + h.p.index + ':' + h.i;
      if (dice.has(key)) assert.equal(dice.get(key), h.r);
      dice.set(key, h.r);
    }
    if (random() < 0.3) t.resync(now + random() * 0.05);
  }
});
test('edits never repeat or lose a hit', () => {
  const random = seeded(8),
    { t, tracks } = start(),
    heard = new Map();
  let now = 0,
    pending = [];
  for (let k = 0; k < 4000; k++) {
    pending.push(...t.crossings(now, now + 0.3, random));
    now += random() * 0.09;
    for (const h of pending.filter(h => h.t <= now)) {
      const last = heard.get(h.p);
      if (last !== undefined) assert.equal(h.i, last + 1);
      heard.set(h.p, h.i);
    }
    pending = pending.filter(h => h.t > now);
    if (random() < 0.2) {
      pending = [];
      t.resync(now);
      if (random() < 0.5) t.step(tracks[Math.floor(random() * 3)], random() < 0.5 ? 1 : -1);
    }
  }
  assert.equal(t.skipped, 0);
});
test('positions are continuous through tempo changes, pause and resume', () => {
  const { t, tracks } = start(),
    p = tracks[0].planets[2];
  t.crossings(0, 0.3);
  const before = t.at(p, 10);
  t.resync(10);
  t.step(tracks[0], 1);
  assert.equal(t.at(p, 10), before);
  t.resync(12);
  const held = t.at(p, 12);
  t.t0 = 500;
  assert.equal(t.at(p, 500), held);
  assert.ok(t.at(p, 501) > held);
});
test('all 18 planets return when the loop timer reaches zero', () => {
  const { t, tracks } = start(classic(2));
  t.step(tracks[1], 1);
  const at = t.planets.map(p => frac(t.at(p, 0))),
    end = t.remaining(0);
  t.planets.forEach((p, i) => {
    const d = Math.abs(frac(t.at(p, end)) - at[i]);
    assert.ok(Math.min(d, 1 - d) < 1e-6);
  });
});
// Beats of the ensemble at which a galaxy's own beat falls, over the next bars.
const offBeat = (t, tr) => {
  const d = (t.total * tr.num) / tr.den - tr.beat;
  return Math.abs(d - 4 * Math.round(d / 4));
};
test('matched tempos stay on the shared beat however and whenever they change', () => {
  const random = seeded(12);
  for (let i = 0; i < 3; i++) {
    const { t, tracks } = start(classic(i));
    let now = 0;
    for (let k = 0; k < 300; k++) {
      t.crossings(now, now + 0.3, random);
      now += random() * 2;
      t.resync(now);
      if (random() < 0.7) t.match(tracks[Math.floor(random() * 3)], random() < 0.5 ? 1 : -1);
      else t.step(null, random() < 0.5 ? 1 : -1);
      for (const tr of tracks) {
        assert.ok(offBeat(t, tr) < 1e-6);
        assert.ok(ratioOf(tr));
        assert.ok(t.rate(tr) >= 10 - 1e-9 && t.rate(tr) <= 320 + 1e-9);
      }
    }
  }
});
test('at double speed every second hit lands with the ensemble', () => {
  const { t, tracks } = start(classic(0));
  t.crossings(0, 0.3);
  t.resync(7.123);
  while (tracks[2].num / tracks[2].den < 2) t.match(tracks[2], 1);
  const kick = tracks[2].planets[1],
    hits = t
      .crossings(7.123, 40)
      .filter(h => h.p === kick)
      .map(h => (h.t * t.bpm) / 60);
  assert.ok(hits.length > 30);
  for (const b of hits) assert.ok(Math.abs(b - Math.round(b)) < 1e-4, 'kick at beat ' + b);
});
test('matching brings free tempos back to simple ratios on the beat', () => {
  const { t, tracks } = start(classic(1));
  t.resync(5.3);
  for (let i = 0; i < 15; i++) t.step(tracks[2], 1);
  t.step(tracks[0], -1);
  t.crossings(5.3, 5.6);
  t.resync(11.7);
  assert.ok(offBeat(t, tracks[2]) > 0.01);
  t.matchAll();
  for (const tr of tracks) {
    assert.equal(tr.num / tr.den, 1);
    assert.ok(offBeat(t, tr) < 1e-6);
  }
  assert.equal(Math.ceil(t.remaining(11.7)), 1626);
});
test('ratios are ordered and stop at the tempo limits', () => {
  const v = ratios.map(([n, d]) => n / d);
  assert.deepEqual(
    v,
    [...v].sort((a, b) => a - b),
  );
  const { t, tracks } = start(classic(2));
  let n = 0;
  while (!t.match(tracks[0], 1)) n++;
  assert.equal(n, 3);
  assert.deepEqual(t.match(tracks[0], 1), [tracks[0]]);
});
