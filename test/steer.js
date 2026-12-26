// Steers planets so that they are on the meridian whenever they play. Some notes belong to the
// whole song, such as the ones that open a part, and fall while a planet is elsewhere on its
// orbit. It hurries or slows on the way to those, and the music stays as it is. No DOM or audio.

// A planet with this many seconds until its next note goes around once more on the way. With less
// it does so only if it stays within so many times its usual speed, and never in under so many
// seconds. Otherwise it waits on the meridian.
const EASY = 1.5,
  FASTEST = 4,
  SHORTEST = 0.6;
// Beats this close are the same moment.
const SAME = 0.02;

// The stretch between two visits to the meridian that a beat falls in, or one natural orbit if
// nothing calls the planet. `last` is the beat of its latest natural crossing, and `calls` are the
// beats when it plays besides those. `silent` says whether a natural crossing goes unheard.
export function stretch(beat, { last, cycle, bpm, calls, silent }) {
  const own = [-2, -1, 0, 1, 2, 3].map(k => last + k * cycle),
    near = (at, far) => calls.some(call => Math.abs(call - at) < far),
    // An unheard crossing beside a call can be left out, for a gentler path.
    kept = own.filter(at => !near(at, SAME) && !(near(at, cycle / 2 + SAME) && silent(at))),
    visits = [...kept, ...calls]
      .sort((a, b) => a - b)
      .filter((at, i, all) => !i || at - all[i - 1] >= SAME),
    j = visits.findLastIndex(at => at <= beat),
    speed = i => {
      const gap = visits[i + 1] - visits[i];
      if (!(gap > 0)) return 1 / cycle;
      // Gaps are often a plain fraction of an orbit, so a hair less is still enough.
      const enough = gap + SAME,
        time = (enough * 60) / bpm,
        goes =
          enough > 0.9 * cycle || time > EASY || (time > SHORTEST && enough * FASTEST > cycle);
      return goes ? 1 / gap : 0;
    },
    // Speeds blend at the meridian, so that nothing jerks. This mean never turns a planet back.
    blend = (a, b) => (a && b ? (2 * a * b) / (a + b) : 0);
  if (j < 0 || j + 1 >= visits.length) return { from: last, to: last + cycle, natural: true };
  const [before, during, after] = [speed(j - 1), speed(j), speed(j + 1)];
  return {
    from: visits[j],
    to: visits[j + 1],
    waits: !during,
    enter: blend(before, during),
    leave: blend(during, after),
  };
}
// Where the planet is, in turns after the meridian.
export function along({ from, to, waits, enter, leave }, beat) {
  if (waits) return 0;
  const gap = to - from,
    u = (beat - from) / gap;
  return u * (1 - u) ** 2 * gap * enter + u * u * (3 - 2 * u) - u * u * (1 - u) * gap * leave;
}
