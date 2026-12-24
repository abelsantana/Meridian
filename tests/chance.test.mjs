// The six original V3 checks, now run against the production module.
import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldPlay, chancePatterns } from '../core.js';
for (const [i, name] of ['Milky Way', 'Andromeda', 'Whirlpool'].entries()) {
  test(name + ' respects hit chance without moving the orbit', () => {
    for (const chance of [0, 1, 35, 50, 99, 100]) {
      const p = { on: true, track: { i, mute: false }, chance, phase: 0.25, period: 4 };
      let hits = 0;
      for (let k = 0; k < 100; k++) if (shouldPlay(p, () => (k + 0.5) / 100)) hits++;
      assert.equal(hits, chance);
      assert.equal(p.phase, 0.25);
      assert.equal(p.period, 4);
      p.on = false;
      assert.equal(
        shouldPlay(p, () => 0),
        false,
      );
      p.on = true;
      p.track.mute = true;
      assert.equal(
        shouldPlay(p, () => 0),
        false,
      );
    }
  });
  test(name + ' has six probabilities per variation', () => {
    const [loose, sparse] = chancePatterns[i];
    assert.equal(loose.length, 6);
    assert.equal(sparse.length, 6);
    assert.ok(loose.every((n, j) => n <= 100 && n >= sparse[j] && sparse[j] >= 0));
  });
}
