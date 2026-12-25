// The moving sky: a galaxy that turns with the tempo, a star for every planet and, now and
// then, a comet. Every picture is painted once and then only moved.
const tau = 2 * Math.PI,
  DENSE = 3,
  TURN = 64;
const rnd = (a, b) => a + Math.random() * (b - a);
function paint(w, h, draw) {
  const k = document.createElement('canvas');
  k.width = w * DENSE;
  k.height = h * DENSE;
  k.style.cssText = 'width:' + w + 'px;height:' + h + 'px';
  const g = k.getContext('2d');
  g.scale(DENSE, DENSE);
  g.translate(w / 2, h / 2);
  draw(g);
  return k;
}
function halo(g, x, y, a, b, ...cs) {
  g.save();
  g.translate(x, y);
  g.scale(1, b / a);
  const f = g.createRadialGradient(0, 0, 0, 0, 0, a);
  cs.forEach(([at, c]) => f.addColorStop(at, c));
  g.fillStyle = f;
  g.beginPath();
  g.arc(0, 0, a, 0, tau);
  g.fill();
  g.restore();
}
const style = (e, k, v) => {
  const was = (e.was ??= {});
  if (was[k] !== v) e.style[k] = was[k] = v;
};

// Each of `planets` pairs a planet with the color of its star. `calm()` is true when the device asks for less motion: the galaxy holds still and no comets fly.
export function makeSky(far, near, planets, calm = () => false) {
  const size = { W: 1, H: 1, top: 0, bottom: 1 };
  let last = null,
    clock = 0,
    turned = 0,
    glow = 0,
    art = null,
    comet = null,
    due = rnd(16, 40);
  const put = (layer, part) => {
    const e = document.createElement('i');
    e.append(part);
    layer.append(e);
    return e;
  };
  const stars = planets.map(({ planet, color }) => ({
    planet,
    lit: 0,
    x: 0,
    y: 0,
    e: put(
      far,
      paint(34, 34, g => {
        halo(g, 0, 0, 9, 9, [0, '#fff'], [0.18, color + 'cc'], [1, color + '00']);
        for (const [a, b] of [
          [15, 0.8],
          [0.8, 15],
        ])
          halo(g, 0, 0, a, b, [0, '#fff'], [1, color + '00']);
      }),
    ),
  }));
  const streak = put(
    near,
    paint(150, 8, g => {
      const f = g.createLinearGradient(-75, 0, 72, 0);
      f.addColorStop(0, '#9fdcff00');
      f.addColorStop(0.6, '#cfeaff99');
      f.addColorStop(1, '#fff');
      g.fillStyle = f;
      g.beginPath();
      g.moveTo(-75, 0);
      g.lineTo(70, -1.3);
      g.lineTo(74, 0);
      g.lineTo(70, 1.3);
      g.fill();
      halo(g, 70, 0, 4, 4, [0, '#fff'], [1, '#dff3ff00']);
    }),
  );
  streak.style.opacity = 0;
  function place() {
    for (const s of stars) {
      style(s.e, 'opacity', (0.16 + 0.84 * s.lit).toFixed(2));
      style(
        s.e,
        'transform',
        'translate3d(' + s.x + 'px,' + s.y + 'px,0) scale(' + (0.55 + 0.6 * s.lit).toFixed(3) + ')',
      );
    }
    const k = comet ? (clock - comet.at) / 1.5 : 2;
    if (k > 1) {
      comet = null;
      style(streak, 'opacity', '0');
    } else {
      const gone = (size.W * 0.75 + 160) * k ** 0.8;
      style(streak, 'opacity', (Math.sin(Math.PI * k) * 0.95).toFixed(2));
      style(
        streak,
        'transform',
        'translate3d(' +
          (comet.x + comet.dir * gone).toFixed(1) +
          'px,' +
          (comet.y + gone * comet.fall).toFixed(1) +
          'px,0) rotate(' +
          ((Math.atan2(comet.fall, comet.dir) * 360) / tau).toFixed(1) +
          'deg)',
      );
    }
    if (!art) return;
    // One turn every 64 beats, leaning into each beat a little.
    const n = Math.floor(clock),
      f = clock - n,
      still = calm();
    if (!still) turned = n + 0.7 * f + 0.3 * (1 - (1 - f) ** 3);
    art.style.transform =
      'rotate(' +
      (((turned * 360) / TURN) % 360).toFixed(3) +
      'deg) scale(' +
      (still ? 1 : 1 + 0.012 * glow).toFixed(4) +
      ')';
    art.style.opacity = (0.88 + 0.12 * glow).toFixed(3);
  }
  return {
    stars,
    get clock() {
      return clock;
    },
    get comet() {
      return comet;
    },
    // `clear(x,y)` says whether a star would be free of the orbits there.
    resize(to, clear) {
      Object.assign(size, to);
      for (const s of stars) {
        let n = 0;
        do {
          s.x = Math.round(rnd(8, to.W - 8));
          s.y = Math.round(rnd(to.top, to.bottom));
        } while (!clear(s.x, s.y) && ++n < 80);
      }
      place();
    },
    galaxy(canvas) {
      art = canvas;
      place();
    },
    // A planet played.
    hit(p, kick) {
      stars.find(s => s.planet === p).lit = 1;
      if (kick) glow = 1;
    },
    // `beat` counts beats of the song, and `ms` is the time since the last frame.
    frame(beat, ms) {
      const step = last === null ? 0 : beat - last,
        on = Math.floor(clock);
      last = beat;
      if (step > 0 && step < 2) clock += step;
      for (const s of stars) s.lit = s.lit < 0.01 ? 0 : s.lit * Math.exp(-ms / 150);
      glow *= Math.exp(-ms / 190);
      if (Math.floor(clock) > on) {
        glow = Math.max(glow, 0.4);
        // A comet leaves on a beat, once in 48 to 112 beats.
        if (clock >= due && !calm()) {
          const dir = Math.random() < 0.5 ? -1 : 1;
          due = clock + rnd(48, 112);
          comet = {
            at: Math.floor(clock),
            dir,
            x: dir > 0 ? rnd(-150, size.W * 0.2) : rnd(size.W * 0.8, size.W),
            y: rnd(size.top, size.top + (size.bottom - size.top) * 0.5),
            fall: rnd(0.16, 0.5),
          };
        }
      }
      place();
    },
  };
}
