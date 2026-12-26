// Browser checks, in Chromium or with BROWSER=webkit in Safari's engine. Audio is rendered offline or observed on the real audio clock.
import { test as check, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import * as playwright from 'playwright';
import { instruments } from '../../songs.js';
import { build } from '../../tools/stamp.mjs';
import { classic } from '../helpers.mjs';
const safari = process.env.BROWSER === 'webkit';
// A check that hangs fails by name after three minutes, instead of holding up the rest.
const test = (name, ...rest) => {
  const run = rest.pop();
  return check(name, { timeout: 180000, ...rest[0] }, run);
};
// Some checks read the browser through tools only Chromium has.
const chromiumOnly = { skip: safari && 'needs Chromium tools' };
const types = {
  html: 'text/html',
  css: 'text/css',
  js: 'text/javascript',
  png: 'image/png',
  webmanifest: 'application/manifest+json',
};
const server = createServer((q, r) => {
  let path = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (path.endsWith('/')) path += 'index.html';
  try {
    const body = readFileSync('.' + path);
    r.writeHead(200, { 'content-type': types[path.split('.').pop()] ?? 'text/plain' }).end(body);
  } catch {
    r.writeHead(404).end();
  }
});
let browser, base;
before(async () => {
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  base = 'http://127.0.0.1:' + server.address().port + '/';
  browser = safari
    ? await playwright.webkit.launch()
    : await playwright.chromium.launch({
        args: ['--autoplay-policy=no-user-gesture-required'],
        executablePath: process.env.CHROMIUM || undefined,
      });
});
after(async () => {
  server.close();
  await browser?.close();
});
const phone = { hasTouch: true, isMobile: true, deviceScaleFactor: 2 };
// Most checks need music that never changes, so they run with the three songs V3 came with as the
// built-in ones. `songs: true` keeps the real ones.
const v3Presets =
  'export const presets = ' +
  JSON.stringify(
    [0, 1, 2]
      .map(classic)
      .map(({ title, home, bpm, parts }) => ({
        title,
        ...home,
        bpm,
        galaxies: parts.map(({ level, notes }) => ({
          level,
          notes: notes.map(p => [p.n, instruments[p.voice], p.period, (1 - p.phase) * p.period]),
        })),
      })),
  );
async function open(t, { w = 1280, h = 800, path = '', storage, songs, ...options } = {}) {
  const context = await browser.newContext({ viewport: { width: w, height: h }, ...options });
  t.after(() => context.close());
  if (!songs)
    await context.route('**/presets.js', route =>
      route.fulfill({ contentType: 'text/javascript', body: v3Presets }),
    );
  if (storage)
    await context.addInitScript(s => {
      if (!localStorage.seeded) {
        localStorage.seeded = 1;
        for (const k in s) localStorage.setItem(k, s[k]);
      }
    }, storage);
  const page = await context.newPage();
  page.problems = [];
  page.on('pageerror', e => page.problems.push(e.message));
  await page.goto(base + path);
  await page.waitForTimeout(250);
  return page;
}
const wait = (page, ms) => page.waitForTimeout(ms);
// Records every note the engine starts.
const spy = page =>
  page.evaluate(() => {
    const e = meridian.engine,
      ring = e.ring;
    window.rung = [];
    e.ring = function (p, t, ...rest) {
      rung.push({ p: p.track.index + ':' + p.index, t, now: this.ctx.currentTime });
      return ring.call(this, p, t, ...rest);
    };
  });
// Opens every planet's More section on the Celestials page.
const more = page =>
  page.evaluate(() => document.querySelectorAll('.more').forEach(fold => (fold.open = true)));
const KEY = 'meridian.v3.saved.1',
  fixture = () => readFileSync('tests/fixtures/v3-saved.json', 'utf8');

test('V1, V2 and V4.1 load without errors', async t => {
  for (const path of ['', 'versions/v1/', 'versions/v2/'])
    assert.deepEqual((await open(t, { path })).problems, []);
});
test('notes are scheduled ahead, never late, and stay together', async t => {
  const p = await open(t);
  await spy(p);
  await p.click('#next');
  await p.click('#next');
  await p.click('#play');
  await wait(p, 8000);
  const r = await p.evaluate(() => rung);
  assert.ok(r.length >= 60, String(r.length));
  const lead = Math.min(...r.map(x => x.t - x.now));
  t.diagnostic(r.length + ' notes, least lead ' + (lead * 1000).toFixed(0) + ' ms');
  assert.ok(lead > 0);
  const times = [...new Set(r.map(x => x.t))].sort((a, b) => a - b);
  assert.ok(
    times.slice(1).every((x, i) => x - times[i] > 1e-4),
    'no near misses',
  );
});
test('a blocked page keeps time inside the look-ahead, and recovers from a long stall', async t => {
  const p = await open(t);
  await spy(p);
  await p.click('#play');
  await wait(p, 1500);
  const block = ms =>
    p.evaluate(ms => {
      const end = performance.now() + ms;
      while (performance.now() < end);
    }, ms);
  for (let i = 0; i < 8; i++) {
    await block(150);
    await wait(p, 120);
  }
  assert.equal(await p.evaluate(() => meridian.engine.clock.skipped), 0);
  await block(3000);
  await wait(p, 400);
  const r = await p.evaluate(() => rung);
  assert.ok(r.every(x => x.t >= x.now));
  assert.ok(
    Math.max(...Object.values(Object.groupBy(r, x => x.p + '@' + x.now)).map(x => x.length)) <= 2,
  );
});
test('interruption freezes the music and resumes without a burst', async t => {
  const p = await open(t);
  await spy(p);
  await p.click('#play');
  await wait(p, 1500);
  await p.evaluate(() => meridian.engine.ctx.suspend());
  await wait(p, 3000);
  const at = await p.evaluate(() => ({
    n: rung.length,
    live: meridian.engine.live,
    label: play.ariaLabel,
    text: document.getElementById('status').textContent,
    pos: meridian.engine.pos(meridian.tracks[0].planets[0]),
  }));
  assert.equal(at.live, false);
  assert.equal(at.label, 'Resume');
  assert.match(at.text, /interrupted/);
  await wait(p, 1500);
  assert.equal(await p.evaluate(() => rung.length), at.n);
  await p.click('#play');
  await wait(p, 500);
  const r = await p.evaluate(
    n => ({
      fresh: rung.slice(n),
      live: meridian.engine.live,
      label: play.ariaLabel,
      pos: meridian.engine.pos(meridian.tracks[0].planets[0]),
    }),
    at.n,
  );
  assert.equal(r.live, true);
  assert.equal(r.label, 'Pause');
  assert.ok(r.pos - at.pos < 0.4, 'continues from where it stopped');
  assert.ok(r.fresh.length < 12);
  assert.ok(r.fresh.every(x => x.t > x.now));
});
test('an audio clock that stops is noticed and rebuilt', async t => {
  const p = await open(t);
  await p.click('#play');
  await wait(p, 500);
  await p.evaluate(() => {
    const { ctx } = meridian.engine,
      at = ctx.currentTime;
    window.old = ctx;
    Object.defineProperty(ctx, 'currentTime', { get: () => at });
  });
  await wait(p, 2600);
  assert.equal(await p.getAttribute('#play', 'aria-label'), 'Resume');
  await p.click('#play');
  await wait(p, 600);
  assert.deepEqual(await p.evaluate(() => [meridian.engine.ctx !== old, meridian.engine.status]), [
    true,
    'playing',
  ]);
});
test('hidden pages keep playing with a longer runway', async t => {
  const p = await open(t);
  await spy(p);
  await p.click('#play');
  await wait(p, 500);
  await p.evaluate(() => {
    Object.defineProperty(document, 'hidden', { get: () => true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    window.frames = 0;
    const raf = requestAnimationFrame;
    window.requestAnimationFrame = f => {
      window.frames++;
      return raf(f);
    };
  });
  await wait(p, 4000);
  const r = await p.evaluate(() => ({
    status: meridian.engine.status,
    frames: window.frames,
    ahead: Math.max(...rung.map(x => x.t)) - meridian.engine.ctx.currentTime,
    saved: !!localStorage['meridian.v4.working'],
  }));
  assert.equal(r.status, 'playing');
  assert.equal(r.frames, 0);
  assert.ok(r.ahead > 4);
  assert.ok(r.saved);
});
test('pause, reset and song changes cancel notes that have not started', async t => {
  const p = await open(t);
  const pending = () =>
    p.evaluate(() => {
      const e = meridian.engine;
      return e.notes.filter(n => n.start > e.ctx.currentTime + 0.02).length;
    });
  await p.evaluate(() => {
    const {
      engine: e,
      tracks: [a],
    } = meridian;
    e.edit(() => {
      a.num = 320;
      a.den = 78;
      a.arp = '1';
    });
  });
  await p.click('#play');
  await wait(p, 700);
  assert.ok((await pending()) > 0);
  await p.click('#play');
  assert.equal(await pending(), 0);
  await p.click('#play');
  await wait(p, 700);
  await p.click('#next');
  await wait(p, 50);
  assert.ok(
    await p.evaluate(() => {
      const e = meridian.engine;
      return e.notes.every(n => n.hit >= e.clock.t0 || n.hit === 0);
    }),
  );
  await p.evaluate(() => {
    meridian.tracks[0].arp = '1';
  });
  await wait(p, 500);
  await p.click('#reset');
  assert.equal(await p.evaluate(() => meridian.tracks[0].arp), '0');
});
test('output never exceeds full scale, even with every hit aligned', async t => {
  const p = await open(t, { songs: true });
  const peaks = await p.evaluate(async () => {
    const { book, form, harmony } = meridian,
      { Engine } = await import('/audio.js'),
      out = {};
    const render = async (name, song, volume = 0.6, seconds = 20) => {
      const tracks = song.parts.map((x, i) => {
          const tr = { ...x, index: i };
          tr.planets = x.notes.map((n, j) => ({ ...n, track: tr, index: j }));
          return tr;
        }),
        ctx = new OfflineAudioContext(2, seconds * 48000, 48000);
      const e = new Engine(tracks, { ctx, volume });
      e.clock.bpm = song.bpm;
      e.clock.reset();
      e.open();
      // Everything that a new song can do at once.
      if (song.arranged) e.form = new form.Form(song);
      if (song.chords) e.harmony = new harmony.Harmony(song.chords);
      e.daring = song.daring;
      e.prepare();
      e.clock.t0 = 0.05;
      e.schedule(0, seconds);
      const b = await ctx.startRendering();
      let peak = 0;
      for (const x of b.getChannelData(0)) peak = Math.max(peak, Math.abs(x));
      out[name] = +peak.toFixed(3);
    };
    const loud = (s, v) => {
      s.parts.forEach(x => {
        x.level = 1;
        x.notes.forEach(n => {
          if (v !== undefined) {
            n.voice = v;
            n.period = 4;
            n.phase = 0.99;
          }
        });
      });
      return s;
    };
    for (let i = 0; i < book.PRESETS; i++) {
      await render('preset ' + i, book.preset(i));
      await render('preset ' + i + ' at maximum', loud(book.preset(i)), 1);
    }
    for (const [v, n] of [
      [7, 'kicks'],
      [25, 'pianos'],
      [2, 'organs'],
    ])
      await render('18 aligned ' + n + ' at maximum', loud(book.preset(0), v), 1, 6);
    for (let i = 0; i < 10; i++) await render('generated ' + i, book.composeSong(), 1, 12);
    return out;
  });
  for (const k in peaks) if (!k.startsWith('gen')) t.diagnostic(k + ': ' + peaks[k]);
  for (const k in peaks) assert.ok(peaks[k] > 0.05 && peaks[k] < 0.98, k + ' ' + peaks[k]);
});
test('presets restore documented levels; saved songs keep theirs', async t => {
  const p = await open(t);
  const levels = () =>
    p.evaluate(() => meridian.tracks.map(x => [x.level, +meridian.look(x).slider.value, x.mute]));
  await p.evaluate(() => {
    const s = meridian.look(meridian.tracks[0]).slider;
    s.value = 0;
    s.oninput();
  });
  await p.click('[aria-label="Mute Andromeda"]');
  await p.click('#songs');
  await p.fill('#songName', 'Quiet');
  await p.click('#saveSong');
  await p.click('#songSheet form button');
  const defaults = [
    [0.36, 36, false],
    [0.72, 72, false],
    [0.95, 95, false],
  ];
  await p.click('#next');
  assert.deepEqual(await levels(), defaults);
  await p.click('#songs');
  await p.click('[aria-label="Play Quiet"]');
  const mine = await levels();
  assert.deepEqual(mine[0], [0, 0, false]);
  assert.equal(mine[1][2], true);
  await p.click('#next');
  await p.click('#prev');
  assert.deepEqual(await levels(), defaults);
});
test('real V3 saves open, survive reload, and the working mix returns', async t => {
  const p = await open(t, { storage: { [KEY]: fixture() } });
  await p.click('#songs');
  assert.equal(await p.locator('#savedSongs>div').count(), 3 + 3);
  await p.click('[aria-label="Play V3 edited"]');
  await wait(p, 300);
  await p.click('#play');
  assert.deepEqual(
    await p.evaluate(() => [
      meridian.engine.clock.rate(meridian.tracks[0]),
      meridian.tracks[2].planets[0].chance,
      meridian.tracks[1].mute,
    ]),
    [79, 25, true],
  );
  await p.evaluate(() =>
    meridian.engine.edit(() => {
      meridian.tracks[0].planets[0].n = 80;
    }),
  );
  await p.reload();
  await wait(p, 300);
  assert.deepEqual(
    await p.evaluate(() => [
      document.getElementById('title').textContent,
      meridian.tracks[0].planets[0].n,
      meridian.tracks[2].planets[0].chance,
      meridian.engine.status,
    ]),
    ['V3 edited', 80, 25, 'paused'],
  );
  assert.equal(await p.evaluate(k => JSON.parse(localStorage[k]).length, KEY), 3);
});
test('damaged saves are explained and never block playing or saving', async t => {
  const songs = JSON.parse(fixture()),
    future = structuredClone(songs[0]);
  future.title = 'Future';
  future.parts[0].notes[0].voice = 40;
  const p = await open(t, {
    storage: { [KEY]: JSON.stringify([null, { title: 'Broken' }, future, songs[1]]) },
  });
  await p.click('#songs');
  assert.equal(await p.locator('#savedSongs>div').count(), 4 + 3);
  assert.match(await p.textContent('#notice'), /2 saved songs can’t be opened/);
  await p.fill('#songName', 'Still works');
  await p.click('#saveSong');
  assert.match(await p.textContent('#notice'), /Saved Still works/);
  await p.click('[aria-label="Play Future"]');
  await wait(p, 1500);
  assert.equal(await p.evaluate(() => meridian.engine.status), 'playing');
  assert.deepEqual(p.problems, []);
  const q = await open(t, { storage: { [KEY]: '{bad' } });
  await q.click('#songs');
  assert.match(await q.textContent('#notice'), /set aside/);
  await q.click('#saveSong');
  assert.match(await q.textContent('#notice'), /Saved/);
  assert.equal(await q.evaluate(() => localStorage['meridian.v3.recovered.1']), '{bad');
});
test('an edited mix can be brought back after browsing presets', async t => {
  const p = await open(t);
  await p.evaluate(() => {
    meridian.focusTrack(0);
  });
  await p.click('#mix');
  await p.selectOption('[aria-label="Planet 1 note"]', '81');
  await p.click('#mixer form button');
  await p.evaluate(() => meridian.focusTrack(-1));
  for (let i = 0; i < 4; i++) await p.click('#next');
  await p.click('#songs');
  await p.click('#undoSong');
  assert.equal(await p.evaluate(() => meridian.tracks[0].planets[0].n), 81);
});
test('songs can be renamed, deleted, backed up and restored', async t => {
  const p = await open(t, { storage: { [KEY]: fixture() } });
  await p.click('#songs');
  await p.click('[aria-label="Rename V3 Night Ferry"]');
  assert.equal(await p.inputValue('#askText'), 'V3 Night Ferry');
  await p.fill('#askText', 'Night two');
  await p.press('#askText', 'Enter');
  await p.waitForSelector('[aria-label="Play Night two"]');
  const [file] = await Promise.all([p.waitForEvent('download'), p.click('#backup')]),
    path = await file.path();
  await p.click('[aria-label="Delete Night two"]');
  await p.click('#askNo');
  assert.equal(await p.locator('#savedSongs>div').count(), 3 + 3);
  await p.click('[aria-label="Delete Night two"]');
  await p.click('#askYes');
  await p.waitForFunction(() => /^Deleted/.test(notice.textContent));
  assert.equal(await p.locator('#savedSongs>div').count(), 2 + 3);
  await p.setInputFiles('#backupFile', path);
  await wait(p, 200);
  assert.match(await p.textContent('#notice'), /Added 1 song\. 2 already here/);
  assert.equal(await p.locator('#savedSongs>div').count(), 3 + 3);
});
const sizes = [
  [402, 874],
  [402, 755],
  [402, 670],
  [320, 568],
  [360, 640],
  [375, 553],
  [390, 664],
  [390, 844],
  [430, 932],
  [844, 340],
  [844, 390],
  [667, 375],
  [768, 1024],
  [1024, 600],
  [1280, 800],
];
test('every main control is on screen with a usable touch area at 15 sizes', async t => {
  // The second pass uses a wide font, because system fonts differ between devices.
  for (const [w, h, wide] of [...sizes, ...sizes.map(s => [...s, true])]) {
    const p = await open(t, { w, h, ...(w < 1000 ? phone : {}) });
    if (wide)
      await p.addStyleTag({ content: '*{font-family:"DejaVu Sans",Verdana,sans-serif!important}' });
    // The longest part name an arranged song counts down to.
    await p.evaluate(() => (document.querySelector('#loopLabel').textContent = 'Breakdown in'));
    for (const i of [-1, 1]) {
      await p.evaluate(i => meridian.focusTrack(i), i);
      await wait(p, 120);
      const r = await p.evaluate(() => {
        const all = [...document.querySelectorAll('main>:not(dialog) :is(button,input)')]
            .filter(e => e.offsetParent)
            .map(e => ({
              name: e.ariaLabel || e.textContent || e.id,
              b: e.getBoundingClientRect(),
            })),
          hits = [];
        all.forEach((x, i) =>
          all.slice(i + 1).forEach(y => {
            const w = Math.min(x.b.right, y.b.right) - Math.max(x.b.left, y.b.left),
              h = Math.min(x.b.bottom, y.b.bottom) - Math.max(x.b.top, y.b.top);
            if (w > 3 && h > 3) hits.push(x.name + ' / ' + y.name);
          }),
        );
        return {
          out: all
            .filter(
              ({ b }) =>
                b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1,
            )
            .map(x => x.name),
          small: all
            .filter(({ b }) => b.height < 27.5 || b.width < 35)
            .map(x => x.name + ' ' + Math.round(x.b.width) + '×' + Math.round(x.b.height)),
          hits,
          R: meridian.layout().places[0].R,
        };
      });
      assert.deepEqual(
        [r.out, r.small, r.hits],
        [[], [], []],
        w + '×' + h + (wide ? ' wide font' : '') + ' view ' + i,
      );
      assert.ok(r.R >= 28, w + '×' + h + ' radius ' + r.R);
    }
    await p.context().close();
  }
});
test('tap auditions without moving; drag keeps the finger offset', chromiumOnly, async t => {
  const p = await open(t, { w: 390, h: 844, ...phone });
  await p.evaluate(() => meridian.focusTrack(0));
  await wait(p, 300);
  const cdp = await p.context().newCDPSession(p),
    touch = (type, ...pts) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y]) => ({ x, y })) });
  const look = () =>
    p.evaluate(() => {
      const b = backdrop.getBoundingClientRect(),
        q = meridian.tracks[0].planets[4];
      return {
        x: meridian.look(q).x + b.left,
        y: meridian.look(q).y + b.top,
        pos: q.pos,
        beats: meridian.engine.clock.beats,
      };
    });
  const a = await look();
  await touch('touchStart', [a.x + 10, a.y + 8]);
  await touch('touchMove', [a.x + 14, a.y + 10]);
  await touch('touchEnd');
  assert.deepEqual(await look(), a);
  await touch('touchStart', [a.x + 10, a.y + 8]);
  await touch('touchMove', [a.x + 10, a.y + 20]);
  await touch('touchMove', [a.x + 10, a.y + 21]);
  const near = await look();
  assert.ok(Math.abs(near.pos - a.pos) < 0.01, 'no jump');
  await touch('touchMove', [a.x - 20, a.y + 80]);
  await touch('touchEnd');
  assert.ok(Math.abs((await look()).pos - a.pos) > 0.05);
});
test('swiping empty sky scrolls when the page is taller than the screen', chromiumOnly, async t => {
  const p = await open(t, { w: 375, h: 420, ...phone }),
    cdp = await p.context().newCDPSession(p);
  await p.evaluate(() => meridian.focusTrack(0));
  await wait(p, 200);
  const y = await p.evaluate(() => stage.getBoundingClientRect().top + 10);
  const send = (type, ...touchPoints) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await send('touchStart', { x: 20, y });
  for (let i = 1; i <= 12; i++) {
    await send('touchMove', { x: 20, y: y - i * 8 });
    await wait(p, 16);
  }
  await send('touchEnd');
  await wait(p, 300);
  assert.ok((await p.evaluate(() => scrollY)) > 20);
  const b = await p.locator('#play').boundingBox();
  assert.ok(b.y + b.height <= 420);
});
test('timing can be nudged from the keyboard', async t => {
  const p = await open(t);
  await p.evaluate(() => meridian.focusTrack(0));
  await p.click('#chanceBtn');
  await more(p);
  const at = () => p.evaluate(() => meridian.tracks[0].planets[0].pos),
    a = await at();
  await p.focus('[aria-label="◂ Earlier, Planet 1 Marimba, by ¼ beat"]');
  await p.keyboard.press('Enter');
  assert.ok(Math.abs((await at()) - a - 0.25 / 3) < 1e-9);
});
test('backdrop, orbits and touch share one layout', async t => {
  const p = await open(t);
  await p.evaluate(() => meridian.focusTrack(1));
  await wait(p, 200);
  const off = await p.evaluate(() => {
    const { x, y, R } = meridian.layout().places[0];
    return meridian.tracks[1].planets.map((q, j) =>
      Math.abs(Math.hypot(meridian.look(q).x - x, meridian.look(q).y - y) - R * (0.25 + 0.15 * j)),
    );
  });
  assert.ok(Math.max(...off) < 1e-6);
});
test(
  'edits do not pile up audio nodes, and everything is released after pausing',
  chromiumOnly,
  async t => {
    const p = await open(t),
      cdp = await p.context().newCDPSession(p),
      live = new Set();
    cdp.on(
      'WebAudio.audioNodeCreated',
      ({ node }) => node.nodeType === 'Oscillator' && live.add(node.nodeId),
    );
    cdp.on('WebAudio.audioNodeWillBeDestroyed', ({ nodeId }) => live.delete(nodeId));
    await cdp.send('WebAudio.enable');
    const count = async () => {
      await cdp.send('HeapProfiler.collectGarbage');
      await wait(p, 400);
      return live.size;
    };
    await p.evaluate(() => {
      for (const tr of meridian.tracks) tr.arp = '1';
    });
    await p.click('#play');
    await wait(p, 6000);
    const normal = await count();
    for (let i = 0; i < 150; i++) {
      await p.evaluate(() => meridian.engine.edit(() => {}));
      await wait(p, 15);
    }
    await wait(p, 1000);
    const edited = await count();
    assert.ok(edited < normal * 2 + 60, normal + ' → ' + edited);
    await p.click('#play');
    await wait(p, 10500);
    assert.equal(await count(), 0);
    assert.equal(await p.evaluate(() => meridian.engine.ctx.state), 'suspended');
  },
);
test('paused screens stop drawing; reduced motion keeps orbits smooth without pulses', async t => {
  const frames = async p =>
    p.evaluate(
      () =>
        new Promise(ok => {
          let n = 0;
          const d = CanvasRenderingContext2D.prototype.clearRect;
          CanvasRenderingContext2D.prototype.clearRect = function (...a) {
            n++;
            return d.apply(this, a);
          };
          setTimeout(() => ok(n), 2000);
        }),
    );
  const idle = await open(t);
  assert.equal(await frames(idle), 0);
  await idle.close();
  const p = await open(t, { reducedMotion: 'reduce' });
  await p.click('#play');
  const n = await frames(p);
  assert.ok(n > 60, n + ' frames in 2 s');
});
test('planets move evenly when the audio clock advances in coarse steps', async t => {
  const p = await open(t);
  await p.click('#play');
  await wait(p, 400);
  const moves = await p.evaluate(
    () =>
      new Promise(ok => {
        const { ctx } = meridian.engine,
          g = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'currentTime').get;
        Object.defineProperty(ctx, 'currentTime', {
          get: () => Math.floor(g.call(ctx) / 0.046) * 0.046,
        });
        setTimeout(() => {
          const q = meridian.look(meridian.tracks[2].planets[0]),
            out = [];
          let x = q.x,
            y = q.y;
          const f = () => {
            out.push(Math.hypot(q.x - x, q.y - y));
            x = q.x;
            y = q.y;
            out.length < 120 ? requestAnimationFrame(f) : ok(out.slice(1));
          };
          requestAnimationFrame(f);
        }, 600);
      }),
  );
  const still = moves.filter(m => m < 1e-6).length;
  assert.ok(still < moves.length * 0.1, still + ' of ' + moves.length + ' frames did not move');
});
test('blocked ensemble tempo names the galaxy, and long loops say why', async t => {
  const p = await open(t);
  await p.evaluate(() => {
    const { engine: e, tracks } = meridian;
    e.edit(() => {
      tracks[2].num = 320;
      tracks[2].den = 78;
    });
  });
  await p.click('[aria-label="Increase Ensemble BPM"]');
  assert.match(await p.textContent('#status'), /Whirlpool is already at 320 BPM/);
  const q = await open(t);
  await q.click('#match');
  await q.click('[aria-label="Increase Milky Way BPM"]');
  await wait(q, 100);
  assert.match(await q.textContent('#loopLabel'), /Realigns in/);
  assert.equal(await q.textContent('#loop'), '02:00:00');
});
test('works offline after one visit and keeps songs through an update', async t => {
  // The offline copy checks its files, so nothing may be swapped for a test.
  const p = await open(t, { path: '?offline', songs: true });
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.click('#songs');
  await p.fill('#songName', 'Kept');
  await p.click('#saveSong');
  await p.evaluate(() => caches.open('meridian-0.0.0-old'));
  await p.context().setOffline(true);
  await p.goto(base + '?offline');
  await wait(p, 300);
  await p.click('#play');
  await wait(p, 500);
  assert.deepEqual(
    await p.evaluate(() => [meridian.engine.status, meridian.library.list()[0].song.title]),
    ['playing', 'Kept'],
  );
});
test('every slider shows its level', async t => {
  const p = await open(t);
  await p.evaluate(() => meridian.focusTrack(0));
  await p.click('#chanceBtn');
  assert.ok(
    await p.evaluate(() =>
      [...document.querySelectorAll('input[type=range]')].every(
        e =>
          Math.abs(parseFloat(e.style.getPropertyValue('--at')) - (e.value / e.max) * 100) < 0.01,
      ),
    ),
  );
});
test('planet volume changes the sound, applies to ringing notes and is saved', async t => {
  const p = await open(t);
  await p.evaluate(() => meridian.focusTrack(0));
  await p.click('#play');
  await p.click('#chanceBtn');
  await wait(p, 1500);
  await p.evaluate(() => {
    const s = document.querySelector('[aria-label="Planet 1 Marimba volume"]');
    s.value = 30;
    s.dispatchEvent(new Event('input', { bubbles: true }));
    s.oninput?.();
  });
  await wait(p, 200);
  const r = await p.evaluate(() => {
    const q = meridian.tracks[0].planets[0];
    return {
      level: q.level,
      gains: meridian.engine.notes.filter(n => n.p === q).map(n => n.out.gain.value),
      saved: meridian.capture().parts[0].notes[0].level,
    };
  });
  assert.equal(r.level, 0.3);
  assert.equal(r.saved, 0.3);
  for (const g of r.gains) assert.ok(Math.abs(g - 0.3) < 0.02, String(g));
  await p.click('#chanceDialog form button');
  await p.evaluate(() => meridian.focusTrack(-1));
  await p.click('#next');
  assert.equal(await p.evaluate(() => meridian.tracks[0].planets[0].level), 1);
});
test('tempo buttons use musical ratios until set free, and matching lines them up', async t => {
  const p = await open(t),
    bpm = () =>
      p.evaluate(() => [
        meridian.engine.clock.rate(meridian.tracks[2]),
        meridian.look(meridian.tracks[2]).readout.dataset.unit,
      ]),
    up = '[aria-label="Increase Whirlpool BPM"]';
  await p.click('#play');
  await wait(p, 900);
  await p.click(up);
  await p.click(up);
  assert.deepEqual(await bpm(), [117, '1½×']);
  await p.click('#match');
  await p.click(up);
  assert.deepEqual(await bpm(), [118, 'BPM']);
  await p.click('#match');
  assert.equal((await bpm())[1], '2×');
  assert.equal(await p.textContent('#match'), 'Beat Lock on');
  assert.deepEqual(p.problems, []);
});
test('the main page uses the space it has without overlaps', async t => {
  for (const [w, h] of [
    [320, 568],
    [375, 667],
    [402, 755],
    [402, 874],
    [768, 1024],
    [844, 390],
    [1280, 800],
    [1920, 1080],
  ]) {
    const p = await open(t, { w, h }),
      r = await p.evaluate(() => {
        const { W, places, row } = meridian.layout(),
          s = document.getElementById('stage').getBoundingClientRect(),
          D = places[0].R * 1.08;
        return {
          D,
          row,
          left: Math.min(...places.map(q => q.x)) - D,
          right: W - Math.max(...places.map(q => q.x)) - D,
          top: places[0].y - D - s.top,
          bottom: s.bottom - places[2].y - D,
          gap:
            Math.min(
              ...places.flatMap((a, i) =>
                places.slice(i + 1).map(b => Math.hypot(a.x - b.x, a.y - b.y)),
              ),
            ) -
            2 * D,
        };
      });
    const says = w + '×' + h + ' ' + JSON.stringify(r);
    t.diagnostic(says);
    assert.ok(r.left >= 0 && r.right >= 0 && r.top >= 0 && r.bottom >= 0 && r.gap > 0, says);
    assert.ok(r.gap < 4 || Math.min(r.left, r.right) < 16 || r.top < 10, 'room to grow ' + says);
    await p.context().close();
  }
});
test('the galaxy turns with the tempo, stars follow notes, and the sky can be turned off', async t => {
  const p = await open(t, { w: 402, h: 812, ...phone }),
    at = () =>
      p.evaluate(() =>
        [...document.querySelectorAll('.drift i,#galaxy canvas')]
          .map(e => e.style.transform + e.style.opacity)
          .join('|'),
      ),
    turn = () =>
      p.evaluate(() => [
        +document.querySelector('#galaxy canvas').style.transform.match(/rotate\((.+?)deg/)[1],
        meridian.sky.clock,
      ]);
  const rest = await at();
  await wait(p, 400);
  assert.equal(await at(), rest);
  assert.equal(await p.locator('.drift i').count(), 19);
  await p.evaluate(() => {
    const s = meridian.sky,
      hit = s.hit;
    window.hits = [];
    s.hit = (q, kick) => {
      hit(q, kick);
      hits.push([s.stars.find(x => x.planet === q).lit, kick]);
    };
  });
  await p.click('#play');
  await wait(p, 3500);
  const [deg, beats] = await turn(),
    hits = await p.evaluate(() => window.hits);
  assert.ok(hits.length > 3 && hits.every(h => h[0] === 1) && hits.some(h => h[1]));
  assert.ok(beats > 2 && beats < 6, 'beats ' + beats);
  assert.ok(Math.abs(deg - (beats * 360) / 64) < 1, deg + '° after ' + beats + ' beats');
  await p.click('#play');
  await wait(p, 3500);
  const paused = await at();
  await wait(p, 400);
  assert.equal(await at(), paused);
  // Each background can be hidden while composing. The visualizer shows both regardless.
  const seen = () => p.evaluate(() => [!!galaxy.offsetWidth, !!far.offsetWidth]),
    specks = () =>
      p.evaluate(() => {
        const { data } = backdrop.getContext('2d').getImageData(0, 0, backdrop.width, 60);
        let n = 0;
        for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 60 && data[i] > 120) n++;
        return n;
      });
  assert.deepEqual(await seen(), [true, true]);
  assert.ok((await specks()) > 5);
  await p.click('#help');
  const top = await p.evaluate(() => {
    const b = bgStars.getBoundingClientRect();
    // After the introduction and before the sections.
    const intro = guide.querySelector('p').getBoundingClientRect(),
      sections = guide.querySelector('h3').getBoundingClientRect();
    return [b.top > intro.bottom, b.bottom < sections.top, guide.scrollTop];
  });
  assert.deepEqual(top, [true, true, 0]);
  await p.uncheck('#bgStars');
  await wait(p, 100);
  assert.deepEqual(await seen(), [true, false]);
  assert.equal(await specks(), 0);
  await p.uncheck('#bgGalaxy');
  await wait(p, 100);
  assert.deepEqual(await seen(), [false, false]);
  await p.click('#guide form button');
  await p.click('#show');
  await wait(p, 200);
  assert.deepEqual(await seen(), [true, true]);
  await p.click('#showExit');
  await wait(p, 200);
  assert.deepEqual(await seen(), [false, false]);
  await p.reload();
  await wait(p, 300);
  assert.deepEqual(await seen(), [false, false]);
  // Turning one back on starts it at once, with Help still open.
  await p.click('#play');
  await p.click('#help');
  await p.check('#bgGalaxy');
  await wait(p, 400);
  assert.deepEqual(await seen(), [true, false]);
  const first = (await turn())[0];
  await wait(p, 900);
  assert.ok((await turn())[0] !== first, 'the galaxy turns again');
  assert.deepEqual(p.problems, []);
  const old = await open(t, { storage: { 'meridian.v3.sky': 'off' } });
  assert.deepEqual(
    await old.evaluate(() => [bgGalaxy.checked, bgStars.checked, !!galaxy.offsetWidth]),
    [false, false, false],
  );
});
test('dial marks show where each note fell in the bar, and open galaxies light their notes', async t => {
  const p = await open(t, { w: 402, h: 812, ...phone });
  await p.click('#play');
  await wait(p, 5200);
  const r = await p.evaluate(() => {
    const tr = meridian.tracks[2],
      kick = tr.planets.find(q => q.voice === 7);
    return {
      kicks: meridian
        .look(tr)
        .marks.filter(m => m.color === meridian.look(kick).color)
        .map(m => m.at),
      all: meridian.tracks.flatMap(x => meridian.look(x).marks.map(m => (m.at * 8) % 1)),
    };
  });
  assert.ok(r.kicks.length >= 2);
  for (const at of r.kicks)
    assert.ok(Math.min(at, 1 - at, Math.abs(at - 0.5)) < 0.002, 'kick at ' + at);
  for (const x of r.all) assert.ok(Math.min(x, 1 - x) < 0.01, 'half beat ' + x);
  await p.evaluate(() => meridian.focusTrack(0));
  await wait(p, 200);
  const tuned = () => p.evaluate(() => meridian.layout().places[0]).then(q => q.tuned);
  assert.equal(await tuned(), true);
  const lit = await p.waitForFunction(
    () => {
      const x = meridian.tracks[0];
      return (
        meridian.look(x).lit.length &&
        meridian
          .look(x)
          .lit.every(k =>
            x.planets.some(q => q.n % 12 === k.n && meridian.look(q).color === k.color),
          )
      );
    },
    null,
    { timeout: 9000 },
  );
  assert.ok(lit);
  await p.click('#chanceBtn');
  await p.click('#sets button:last-child');
  await p.click('#chanceDialog form button');
  await wait(p, 200);
  assert.equal(await tuned(), false);
  await p.evaluate(() => meridian.focusTrack(-1));
  await p.click('#show');
  await wait(p, 2500);
  assert.ok(await p.evaluate(() => meridian.tracks.some(x => meridian.look(x).marks.length)));
  assert.deepEqual(p.problems, []);
});
test('inside a galaxy the arrows change the galaxy, and only the main page changes the song', async t => {
  const p = await open(t, { w: 320, h: 568, ...phone }),
    text = id => p.textContent(id),
    sides = async () => [await text('#prev'), await text('#next')];
  assert.deepEqual(await sides(), ['Sun Dogs', 'Night Ferry']);
  assert.equal(await text('#song'), '');
  assert.ok(
    await p.evaluate(() =>
      ['prev', 'next'].every(id => {
        const b = document.getElementById(id),
          [i, n] = [b.firstChild, b.lastChild].map(e => e.getBoundingClientRect());
        return (
          Math.abs(i.x + i.width / 2 - n.x - n.width / 2) < 0.6 &&
          n.left >= 0 &&
          n.right <= innerWidth &&
          b.lastChild.scrollWidth <= b.lastChild.clientWidth
        );
      }),
    ),
  );
  const wide = await p.evaluate(() => meridian.look(meridian.tracks[0]).slider.offsetWidth);
  await p.evaluate(() => meridian.focusTrack(0));
  assert.deepEqual(
    [await text('#song'), await text('#title'), ...(await sides())],
    ['Slow Bloom', 'Milky Way', 'Whirlpool', 'Andromeda'],
  );
  assert.ok(await p.isHidden('.chosen>button:first-child'));
  assert.ok(
    (await p.evaluate(() => meridian.look(meridian.tracks[0]).slider.offsetWidth)) > wide * 1.3,
  );
  for (const name of ['Andromeda', 'Whirlpool', 'Milky Way']) {
    await p.click('#next');
    assert.equal(await text('#title'), name);
    assert.equal(await text('#song'), 'Slow Bloom');
  }
  await p.click('#prev');
  assert.equal(await text('#title'), 'Whirlpool');
  await p.click('#view');
  assert.equal(await text('#title'), 'Slow Bloom');
  await p.click('#next');
  assert.equal(await text('#title'), 'Night Ferry');
  await p.click('#songs');
  await p.fill('#songName', 'Mine');
  await p.click('#saveSong');
  await p.click('#songSheet form button');
  assert.equal(await text('#title'), 'Mine');
  assert.match(await p.evaluate(() => meridian.capture().tale ?? ''), /Night Ferry/);
  assert.deepEqual(p.problems, []);
});
test('Help opens section by section, fits every screen and never touches the music', async t => {
  for (const [w, h] of [
    [402, 874],
    [874, 402],
    [320, 568],
    [820, 1180],
    [1280, 800],
  ]) {
    const p = await open(t, { w, h, ...(w < 900 ? phone : {}) }),
      size = w + '×' + h;
    await p.click('#play');
    await p.click('#help');
    await wait(p, 150);
    assert.equal(await p.locator('#guide details').count(), 14);
    assert.equal(await p.locator('#guide details[open]').count(), 0);
    assert.ok(await p.isVisible('#bgGalaxy'));
    const reach = () =>
      p.evaluate(() => {
        const b = document.querySelector('#guide form button').getBoundingClientRect(),
          d = guide.getBoundingClientRect();
        return (
          b.top >= d.top &&
          b.bottom <= Math.min(d.bottom, innerHeight) &&
          document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2).textContent ===
            'Let’s explore' &&
          guide.scrollWidth <= guide.clientWidth
        );
      });
    assert.ok(await reach(), size);
    for (const s of await p.locator('#guide summary').all()) {
      assert.ok((await s.boundingBox()).height >= 44, size);
      await s.scrollIntoViewIfNeeded();
      await s.focus();
      const place = () => s.evaluate(e => e.getBoundingClientRect().top),
        before = await place();
      if (w < 400) await s.click({ position: { x: 40, y: 12 } });
      else await p.keyboard.press('Enter');
      assert.equal(await p.evaluate(() => document.activeElement.parentElement.open), true);
      assert.equal(await p.locator('#guide details[open]').count(), 1);
      assert.ok(
        await s.evaluate(e => {
          const a = e.getBoundingClientRect(),
            b = guide.getBoundingClientRect();
          return a.top >= b.top - 1 && a.bottom <= b.bottom;
        }),
        'heading in view at ' + size,
      );
      assert.ok(
        w < 400 ||
          Math.abs((await place()) - before) < 2 ||
          (await p.evaluate(() => guide.scrollTop < 1)),
        'jumped at ' +
          size +
          ' ' +
          before +
          ' → ' +
          (await place()) +
          ' ' +
          (await s.textContent()),
      );
    }
    const last = p.locator('#guide summary').last();
    await last.focus();
    await p.keyboard.press('Enter');
    assert.equal(await p.locator('#guide details[open]').count(), 0);
    await p.keyboard.press('Enter');
    assert.ok(await reach(), size + ' open');
    await p.evaluate(() => {
      guide.scrollTop = 1e6;
    });
    assert.ok(await reach(), size + ' end');
    const text = await p.textContent('#guide');
    assert.doesNotMatch(text, /\[|gold line|New ensemble/);
    // The test machines draw Safari's pages slowly enough to miss an odd note.
    const [status, skipped] = await p.evaluate(() => [
      meridian.engine.status,
      meridian.engine.clock.skipped,
    ]);
    assert.equal(status, 'playing');
    assert.ok(skipped <= (safari ? 3 : 0), skipped + ' skipped');
    await p.click('#guide form button');
    assert.ok(await p.isHidden('#guide'));
    await p.click('#help');
    assert.equal(await p.locator('#guide details[open]').count(), 0);
    assert.deepEqual(p.problems, []);
    await p.context().close();
  }
});
test('landscape spreads the controls, and keeps a galaxy tempo and loop on top of the player', async t => {
  for (const [w, h] of [
    [568, 320],
    [667, 375],
    [844, 390],
    [874, 402],
    [932, 430],
    [956, 440],
  ]) {
    const p = await open(t, { w, h, ...phone });
    const read = i =>
      p.evaluate(async i => {
        meridian.focusTrack(i);
        for (let n = 0; n < 2; n++) await new Promise(requestAnimationFrame);
        const b = [...document.querySelectorAll('.title,.edit,#voices,.track,.count,footer')]
          .filter(e => e.offsetParent)
          .map(e => e.getBoundingClientRect())
          .sort((a, b) => a.top - b.top);
        return {
          gaps: b.slice(1).map((x, i) => x.top - b[i].bottom),
          top: b[0].top,
          end: innerHeight - b.at(-1).bottom,
          menu: document.querySelector('header').getBoundingClientRect().top,
        };
      }, i);
    const wide = await read(-1),
      says = r => w + '×' + h + ' ' + JSON.stringify(r);
    if (h > 330) {
      assert.ok(Math.max(...wide.gaps) - Math.min(...wide.gaps) < 1.5, says(wide));
      assert.ok(Math.min(...wide.gaps) >= 3, says(wide));
    }
    for (const world of [0, 2]) {
      const r = await read(world),
        [menus, planets, tempo, loop, player] = r.gaps;
      assert.ok(Math.abs(loop) < 6 && Math.abs(player) < 6, says(r));
      assert.ok(r.end >= 0 && r.end < 24 && r.top >= 0, says(r));
      if (h >= 375) assert.ok(r.top > 20 && menus > 12 && planets > 10 && tempo > 14, says(r));
      assert.ok(Math.abs(r.menu - wide.menu) < 8, says([r.menu, wide.menu]));
    }
    await p.context().close();
  }
});
test('nothing sits under the iPhone island or its blur', chromiumOnly, async t => {
  const context = await browser.newContext({ viewport: { width: 402, height: 874 }, ...phone });
  t.after(() => context.close());
  const p = await context.newPage(),
    cdp = await context.newCDPSession(p);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', {
    insets: { top: 62, topMax: 62, bottom: 34, bottomMax: 34 },
  });
  await p.goto(base);
  await wait(p, 300);
  const box = sel =>
      p.evaluate(s => {
        const b = document.querySelector(s).getBoundingClientRect();
        return [b.top, b.bottom];
      }, sel),
    clear = async (sel, say = sel) => {
      const [top, bottom] = await box(sel);
      assert.ok(top >= 99 && bottom <= 874 - 10, say + ' ' + top + '–' + bottom);
    };
  await clear('header');
  for (const [opener, menu, world] of [
    ['#title', '#keyGuide', -1],
    ['#songs', '#songSheet', -1],
    ['#help', '#guide', -1],
    ['#mix', '#mixer', 0],
    ['#chanceBtn', '#chanceDialog', 0],
  ]) {
    await p.evaluate(i => meridian.focusTrack(i), world);
    await p.click(opener);
    await clear(menu);
    await p.locator(menu + ' form button').scrollIntoViewIfNeeded();
    await clear(menu + ' form button');
    await p.click(menu + ' form button');
  }
  await p.evaluate(() => meridian.focusTrack(-1));
  await p.click('#show');
  await p.check('#pin');
  await wait(p, 300);
  for (const world of [-1, 0, 2]) {
    await p.evaluate(i => meridian.focusTrack(i), world);
    await wait(p, 150);
    assert.ok(
      await p.evaluate(() =>
        meridian.layout().places.every(q => q.y - q.R * (q.tuned ? 1.19 : 1.08) >= 99),
      ),
      'galaxies in view ' + world,
    );
    await wait(p, 500);
    await clear('#showBrand');
    await clear('#showInfo');
    await clear('#showBar');
    // The wordmark and the names stay on opposite sides, clear of the orbits.
    const r = await p.evaluate(() => {
      const b = showBrand.getBoundingClientRect(),
        n = showName.getBoundingClientRect(),
        m = b.top + b.height / 2;
      return {
        left: b.left,
        right: b.right,
        name: n.right,
        above: b.bottom < n.top,
        over: meridian
          .layout()
          .places.some(q => Math.abs(q.y - m) < q.R && b.right > q.x - q.R * 1.09 && b.left < q.x),
      };
    });
    assert.ok(
      r.left >= 0 && r.right < 220 && r.name > 380 && r.above && !r.over,
      world + ' ' + JSON.stringify(r),
    );
  }
});
test('the golden line runs through the wordmark at every size', async t => {
  for (const [w, h] of [
    [402, 874],
    [874, 402],
    [667, 375],
    [320, 568],
    [1280, 800],
  ]) {
    const p = await open(t, { w, h, ...(w < 900 ? { ...phone, deviceScaleFactor: 3 } : {}) }),
      shot = (await p.locator('header .signature').screenshot()).toString('base64');
    const r = await p.evaluate(async src => {
      const i = new Image();
      i.src = 'data:image/png;base64,' + src;
      await i.decode();
      const c = document.createElement('canvas');
      c.width = i.width;
      c.height = i.height;
      const g = c.getContext('2d');
      g.drawImage(i, 0, 0);
      const x = Math.round(i.width * 0.07),
        { data } = g.getImageData(x, 0, 1, i.height);
      let best = 0;
      for (let k = 0; k < data.length; k += 4) best = Math.max(best, data[k]);
      return { best, line: document.querySelector('#wordmark rect').getBBox().height };
    }, shot);
    assert.ok(r.best > 90 && r.line > 2, w + '×' + h + ' ' + JSON.stringify(r));
    await p.context().close();
  }
});
test('a pause is silent at once, and the orbits glide to rest over three seconds', async t => {
  const p = await open(t);
  await spy(p);
  const look = () =>
    p.evaluate(() => {
      const e = meridian.engine,
        t = e.now(),
        q = meridian.tracks[2].planets[0];
      return {
        t,
        wall: performance.now(),
        pos: e.clock.at(q, t),
        status: e.status,
        pending: e.notes.filter(n => n.start > e.ctx.currentTime + 0.02).length,
        skipped: e.clock.skipped,
        rung: rung.length,
      };
    });
  await p.click('#play');
  await wait(p, 1500);
  await p.click('#play');
  const a = await look();
  assert.equal(a.status, 'paused');
  assert.equal(a.pending, 0);
  const steps = [a];
  for (let i = 0; i < 7; i++) {
    await wait(p, 450);
    steps.push(await look());
  }
  const speed = steps
    .slice(1)
    .map((s, i) => (s.t - steps[i].t) / ((s.wall - steps[i].wall) / 1000));
  assert.ok(speed[0] > 0.4 && speed[0] < 1, 'starts gently ' + speed);
  speed.slice(1).forEach((v, i) => assert.ok(v <= speed[i] + 0.02, 'keeps slowing ' + speed));
  assert.ok(speed.at(-1) < 0.01, 'comes to rest ' + speed);
  const rest = steps.at(-1);
  assert.ok(rest.pos > a.pos);
  assert.equal(rest.rung, a.rung, 'no new notes while slowing');
  await wait(p, 400);
  assert.equal((await look()).pos, rest.pos);
  await p.evaluate(() => {
    window.at = null;
    const e = meridian.engine,
      s = e.sync;
    e.sync = function () {
      const was = this.live;
      s.call(this);
      if (!was && this.live)
        window.at = this.clock.at(meridian.tracks[2].planets[0], this.clock.t0);
    };
  });
  await p.click('#play');
  await wait(p, 500);
  assert.ok(
    Math.abs((await p.evaluate(() => window.at)) - rest.pos) < 1e-6,
    'plays on from where it came to rest',
  );
  assert.equal((await look()).skipped, a.skipped);
  // Playing again, editing or changing songs part way through is fine too.
  await p.click('#play');
  await wait(p, 500);
  const mid = (await look()).pos;
  await p.evaluate(() => meridian.focusTrack(2));
  await p.click('#voices button');
  await wait(p, 100);
  assert.ok((await look()).pos >= mid);
  await p.click('#play');
  await wait(p, 400);
  assert.equal((await look()).status, 'playing');
  await p.click('#play');
  await wait(p, 200);
  await p.evaluate(() => meridian.change(meridian.book.preset(1), 1));
  const fresh = (await look()).pos;
  await wait(p, 500);
  assert.equal((await look()).pos, fresh);
  assert.deepEqual(p.problems, []);
});
test('held sideways, the visualizer puts the wordmark diagonally opposite the song name', async t => {
  for (const [w, h] of [
    [874, 402],
    [568, 320],
    [1280, 800],
  ]) {
    const p = await open(t, { w, h, ...(w < 900 ? phone : {}) }),
      look = () =>
        p.evaluate(() => {
          const b = showBrand.getBoundingClientRect(),
            n = showName.getBoundingClientRect(),
            c = showBar.getBoundingClientRect();
          return {
            right: innerWidth - b.right,
            bottom: innerHeight - b.bottom,
            name: [n.left, n.top],
            shown: +getComputedStyle(showBrand).opacity,
            meets: b.left < c.right && b.top < c.bottom,
            bar: +getComputedStyle(showBar).opacity,
            over: meridian
              .layout()
              .places.some(
                q => Math.hypot(q.x - Math.max(b.left, Math.min(q.x, b.right)), q.y - b.top) < q.R,
              ),
          };
        });
    for (const world of [-1, 1]) {
      await p.evaluate(i => meridian.focusTrack(i), world);
      if (world < 0) {
        await p.click('#show');
        await p.check('#pin');
      }
      await wait(p, 1200);
      const up = await look();
      assert.ok(
        up.bar < 0.05 || !up.meets || up.shown < 0.05,
        'controls stay clear ' + JSON.stringify(up),
      );
      await p.evaluate(() => app.classList.remove('bar'));
      await wait(p, 1100);
      const r = await look();
      assert.ok(
        r.right >= 0 &&
          r.right < 70 &&
          r.bottom >= 14 &&
          r.bottom < 40 &&
          r.name[0] < 70 &&
          r.name[1] < 40 &&
          r.shown === 1 &&
          !r.over,
        w + ' ' + world + ' ' + JSON.stringify(r),
      );
    }
    await p.context().close();
  }
});
test('no menu opens a picker or the keyboard by itself', async t => {
  const p = await open(t, { w: 402, h: 812, ...phone });
  for (const [opener, world] of [
    ['#keyInfo', -1],
    ['#title', -1],
    ['#songs', -1],
    ['#help', -1],
    ['#mix', 0],
    ['#chanceBtn', 0],
    ['#mix', 2],
    ['#chanceBtn', 2],
  ]) {
    await p.evaluate(i => meridian.focusTrack(i), world);
    await p.click(opener);
    assert.equal(
      await p.evaluate(
        () =>
          document.activeElement.tagName +
          (document.activeElement.closest('dialog[open]') ? ' in menu' : ''),
      ),
      'H2 in menu',
      opener,
    );
    await p.click('dialog[open] form button');
  }
  assert.equal(await p.locator('dialog').count(), 6);
  assert.deepEqual(p.problems, []);
});
test('descriptions live in the song info only', async t => {
  const p = await open(t, { w: 402, h: 812, songs: true, ...phone });
  assert.match(await p.textContent('#hint'), /Tap a galaxy/);
  for (const i of [1, -1]) {
    await p.evaluate(i => meridian.focusTrack(i), i);
    assert.ok(await p.isHidden('#hint'));
  }
  await p.click('#title');
  assert.equal(await p.textContent('#aboutTitle'), 'Pale Glow');
  assert.match(await p.textContent('#aboutMood'), /^Morning slips in/);
  assert.equal(await p.locator('#pieces p').count(), 3);
  assert.match(await p.textContent('#pieces'), /toss a ball of light/);
  assert.deepEqual(p.problems, []);
});
test('the key follows the galaxies and the whole song can move and return', async t => {
  const p = await open(t),
    notes = () => p.evaluate(() => meridian.tracks.flatMap(tr => tr.planets.map(q => q.n)).join()),
    key = () => p.textContent('#keyInfo'),
    first = await notes();
  assert.equal(await key(), 'D major');
  await p.click('#keyInfo');
  assert.ok(await p.isHidden('#moveHome'));
  await p.click('#moveUp');
  await p.click('#moveUp');
  assert.equal(await key(), 'E major');
  assert.notEqual(await notes(), first);
  assert.match(await p.textContent('#moveHint'), /2 semitones above/);
  await p.click('#moveHome');
  assert.equal(await key(), 'D major');
  assert.equal(await notes(), first);
  for (let i = 0; i < 14 && (await p.isEnabled('#moveUp')); i++) await p.click('#moveUp');
  assert.ok(await p.isDisabled('#moveUp'));
  await p.click('#moveHome');
  await p.click('#keyGuide form button');
  const set = i =>
    p.evaluate(i => {
      meridian.focusTrack(i);
      const m = document.getElementById('mode');
      m.value = 'Natural minor';
      m.onchange();
      meridian.setScale();
    }, i);
  await set(0);
  assert.match(await key(), /^D major · mixed$/);
  await set(1);
  assert.equal(await key(), 'D minor');
  assert.equal(await p.evaluate(() => meridian.state.home.scale), 'Natural minor');
  assert.deepEqual(p.problems, []);
});
test('octave buttons and patterns change what is played, and are saved', async t => {
  const p = await open(t),
    notes = () => p.evaluate(() => meridian.tracks[0].planets.map(q => q.n));
  await p.evaluate(() => meridian.focusTrack(0));
  const a = await notes();
  await p.click('#mix');
  await p.click('#octDown');
  assert.deepEqual(
    await notes(),
    a.map(n => n - 12),
  );
  await p.click('#octUp');
  assert.deepEqual(await notes(), a);
  await p.click('#octUp');
  await p.click('#octUp');
  assert.match(await p.textContent('#rowTip'), /Planet 1 is already in the highest octave/);
  assert.deepEqual(
    await notes(),
    a.map(n => n + 12),
  );
  await p.click('#octDown');
  await p.selectOption('#octave', '1');
  await p.click('#mixer form button');
  await p.click('#chanceBtn');
  await more(p);
  await p.click('[aria-label="▾ Lower octave, Planet 2 Vibraphone"]');
  assert.equal((await notes())[1], a[1] - 12);
  await p.click('#chanceDialog form button');
  await p.evaluate(() => {
    const e = meridian.engine,
      ring = e.ring;
    window.shifts = [];
    e.ring = function (q, t, h, step, ...rest) {
      if (q.track.index === 0 && q.index === 0) shifts.push(step.shift);
      return ring.call(this, q, t, h, step, ...rest);
    };
  });
  await p.click('#play');
  await wait(p, 8000);
  const s = await p.evaluate(() => shifts);
  assert.ok(s.length >= 3);
  s.slice(1).forEach((x, i) => assert.notEqual(x, s[i]));
  await p.reload();
  await wait(p, 300);
  assert.equal(await p.evaluate(() => meridian.tracks[0].octave), 1);
  assert.deepEqual(p.problems, []);
});
test('the starting octave is remembered and patterns are visible', async t => {
  const p = await open(t),
    notes = () => p.evaluate(() => meridian.tracks[0].planets.map(q => q.n)),
    a = await notes();
  await p.evaluate(() => meridian.focusTrack(0));
  await p.click('#mix');
  assert.match(await p.textContent('#octNow'), /as the song began/);
  await p.click('#octDown');
  await p.click('#octDown');
  assert.match(await p.textContent('#octNow'), /2 octaves below the start/);
  await p.reload();
  await wait(p, 300);
  await p.evaluate(() => meridian.focusTrack(0));
  await p.click('#chanceBtn');
  await more(p);
  assert.match(
    await p.textContent('.began:not([hidden])'),
    /2 octaves below the start · back to F♯5/,
  );
  await p.click('.began:not([hidden])');
  await p.click('#chanceDialog form button');
  await p.click('#mix');
  assert.match(await p.textContent('#octNow'), /Mixed/);
  await p.click('#octHome');
  assert.deepEqual(await notes(), a);
  assert.ok(await p.isHidden('#octHome'));
  await p.selectOption('#octave', '1');
  await p.click('#mixer form button');
  await p.click('#play');
  await p.waitForFunction(() => meridian.look(meridian.tracks[0].planets[0]).heard === 1, null, {
    timeout: 9000,
  });
  assert.equal(await p.textContent('#voices button'), 'F♯6▴');
  await p.waitForFunction(() => meridian.look(meridian.tracks[0].planets[0]).heard === 0, null, {
    timeout: 9000,
  });
  assert.equal(await p.textContent('#voices button'), 'F♯5');
  assert.deepEqual(p.problems, []);
});
test('starred songs are the ones the arrows and swipes move through', async t => {
  const p = await open(t, { w: 402, h: 812, ...phone, storage: { [KEY]: fixture() } }),
    title = () => p.textContent('#title');
  await p.click('#songs');
  for (const n of ['V3 edited', 'V3 generated'])
    await p.click('[aria-label="' + n + ' on the main page"]');
  for (const n of ['Night Ferry', 'Sun Dogs'])
    await p.click('[aria-label="' + n + ' on the main page"]');
  await p.click('#songSheet form button');
  await p.click('#play');
  const seen = [await title()];
  for (let i = 0; i < 3; i++) {
    await p.click('#next');
    seen.push(await title());
  }
  assert.deepEqual(seen, ['Slow Bloom', 'V3 edited', 'V3 generated', 'Slow Bloom']);
  assert.equal(await p.evaluate(() => meridian.engine.status), 'playing');
  await p.reload();
  await wait(p, 300);
  await p.click('#prev');
  assert.equal(await title(), 'V3 generated');
  const b = await p.locator('#title').boundingBox(),
    swipe = async d => {
      await p.mouse.move(b.x + b.width / 2, b.y + 10);
      await p.mouse.down();
      await p.mouse.move(b.x + b.width / 2 + d, b.y + 10, { steps: 4 });
      await p.mouse.up();
      await wait(p, 50);
    };
  await swipe(60);
  assert.equal(await title(), 'V3 edited');
  await swipe(-60);
  assert.equal(await title(), 'V3 generated');
  await p.click('#songs');
  await p.click('[aria-label="Rename V3 generated"]');
  await p.fill('#askText', 'Renamed');
  await p.click('#askYes');
  await p.click('#songSheet form button');
  await p.click('#next');
  assert.equal(await title(), 'Slow Bloom');
  await p.click('#prev');
  assert.equal(await title(), 'Renamed');
  await p.click('#songs');
  await p.click('[aria-label="Slow Bloom on the main page"]');
  await p.click('[aria-label="Renamed on the main page"]');
  await p.click('[aria-label="V3 edited on the main page"]');
  assert.match(await p.textContent('#notice'), /at least one/);
  assert.equal(await p.locator('#savedSongs [aria-pressed=true]').count(), 1);
  assert.deepEqual(p.problems, []);
});
test('visualizer controls work, fade away, and never change the notes', async t => {
  for (const [w, h] of [
    [402, 874],
    [320, 568],
    [844, 390],
    [1280, 800],
  ]) {
    const p = await open(t, { w, h, ...(w < 900 ? phone : {}) }),
      small = await p.evaluate(() => meridian.layout().places[0].R),
      text = id => p.textContent(id);
    await p.click('#play');
    await p.click('#show');
    await wait(p, 300);
    const seen = () =>
      p.evaluate(() =>
        [...document.querySelectorAll('main>:not(canvas,dialog,#galaxy,.drift)')]
          .filter(e => e.offsetParent && e.id !== 'stage')
          .map(e => e.id),
      );
    assert.deepEqual(await seen(), ['showInfo', 'showBar']);
    const r = await p.evaluate(() => {
      const { W, H, places } = meridian.layout();
      return {
        R: places[0].R,
        fits: places.every(
          q =>
            q.x - q.R * 1.08 >= 0 &&
            q.x + q.R * 1.08 <= W &&
            q.y - q.R * 1.08 >= 0 &&
            q.y + q.R * 1.08 <= H,
        ),
        apart: places.every((a, i) =>
          places.slice(i + 1).every(b => Math.hypot(a.x - b.x, a.y - b.y) > a.R * 2.1),
        ),
      };
    });
    assert.ok(r.fits && r.apart, w + '×' + h);
    assert.ok(r.R >= small * 0.999, small + ' → ' + r.R);
    const song = () =>
      p.evaluate(() =>
        JSON.stringify(
          meridian.capture().parts.map(t => [t.num, t.den, t.notes.map(n => [n.n, n.on])]),
        ),
      );
    const before = await song(),
      reaches = (id, n) =>
        p.waitForFunction(
          ([id, n]) => +getComputedStyle(document.getElementById(id)).opacity === n,
          [id, n],
          { timeout: 15000 },
        );
    await wait(p, 1500);
    await reaches('showBar', 0);
    await reaches('showInfo', 0);
    await p.mouse.click(w - 4, 4);
    await reaches('showBar', 1);
    await reaches('showInfo', 1);
    assert.equal(await song(), before);
    const inside = () =>
      p.evaluate(() =>
        ['showBar', 'showInfo']
          .flatMap(id => [
            ...document.getElementById(id).querySelectorAll('button,input,small,#showName'),
          ])
          .filter(e => e.offsetParent)
          .filter(e => {
            const b = e.getBoundingClientRect();
            return (
              b.left < 0 ||
              b.right > innerWidth ||
              b.top < 0 ||
              b.bottom > innerHeight ||
              (e.scrollWidth > e.clientWidth + 1 && e.tagName !== 'INPUT')
            );
          })
          .map(e => e.id),
      );
    assert.deepEqual(await inside(), [], w + '×' + h);
    assert.ok(await p.evaluate(() => showBar.scrollWidth <= showBar.clientWidth), w + '×' + h);
    const now = async () => [
        await text('#showName'),
        await text('#showSong'),
        await p.locator('#views [aria-pressed=true]').getAttribute('aria-label'),
      ],
      lands = async name => {
        await p.waitForFunction(
          name =>
            showName.textContent === name && !document.getElementById('sky').getAnimations().length,
          name,
          { timeout: 15000 },
        );
        assert.deepEqual(await inside(), [], w + '×' + h);
        assert.ok(
          await p.evaluate(() => {
            const s = document.getElementById('sky'),
              b = s.getBoundingClientRect(),
              { area } = meridian.layout();
            return (
              !s.style.translate &&
              Math.abs(b.left - area.x) < 1 &&
              Math.abs(b.top - area.y) < 1 &&
              Math.abs(b.width - area.w) < 1
            );
          }),
          'picture in place',
        );
      };
    const swipe = async d => {
      await p.mouse.move(w / 2, h * 0.4);
      await p.mouse.down();
      await p.mouse.move(w / 2 + d, h * 0.4, { steps: 5 });
      await p.mouse.up();
    };
    assert.deepEqual(await now(), ['Slow Bloom', '', 'View All galaxies']);
    // Tap each galaxy to open it, and swipe on through the others and back to all three.
    const at = await p.evaluate(() => meridian.layout().places[1]);
    await p.mouse.click(at.x, at.y - at.R * 0.6);
    await lands('Andromeda');
    assert.deepEqual(await now(), ['Andromeda', 'Slow Bloom', 'View Andromeda']);
    assert.equal(await text('#showPart'), 'Bass & harmony');
    await swipe(-90);
    await lands('Whirlpool');
    assert.equal(await text('#showPart'), 'Rhythm & percussion');
    await swipe(-90);
    await lands('Slow Bloom');
    assert.equal(await text('#showPart'), '');
    await swipe(-90);
    await lands('Milky Way');
    assert.equal(await text('#showPart'), 'Melody');
    await swipe(90);
    await lands('Slow Bloom');
    await swipe(20);
    await wait(p, 300);
    await lands('Slow Bloom');
    await swipe(-90);
    await swipe(-90);
    await swipe(-90);
    await lands('Whirlpool');
    await swipe(-90);
    await lands('Slow Bloom');
    await p.click('#views button:nth-child(4)');
    await lands('Whirlpool');
    await p.click('#songNext');
    assert.deepEqual(await now(), ['Whirlpool', 'Night Ferry', 'View Whirlpool']);
    await p.click('#songPrev');
    await p.keyboard.press('ArrowRight');
    await lands('Slow Bloom');
    await p.fill('#showVolume', '25');
    assert.equal(await p.inputValue('#volume'), '25');
    await p.check('#pin');
    await reaches('showBar', 0);
    assert.equal(await p.evaluate(() => getComputedStyle(showInfo).opacity), '1');
    await p.mouse.click(w - 4, 4);
    await reaches('showBar', 1);
    await p.click('#showPlay');
    assert.equal(await p.getAttribute('#showPlay', 'aria-label'), 'Play');
    await p.click('#showExit');
    await wait(p, 200);
    assert.ok(await p.isVisible('.track'));
    assert.deepEqual(p.problems, []);
    await p.context().close();
  }
});
test(
  'the installed app fills an iPhone screen and keeps its header below the status bar',
  chromiumOnly,
  async t => {
    const context = await browser.newContext({ viewport: { width: 402, height: 812 }, ...phone });
    t.after(() => context.close());
    await context.addInitScript(() =>
      Object.defineProperty(navigator, 'standalone', { get: () => true }),
    );
    const p = await context.newPage(),
      cdp = await context.newCDPSession(p);
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 62, bottom: 34 } });
    await p.goto(base);
    // iOS reports 100vh as the whole 874-point screen while the layout is 812 points tall.
    await p.addStyleTag({
      content: '.installed main{height:calc(100dvh + env(safe-area-inset-top))!important}',
    });
    await wait(p, 300);
    const r = await p.evaluate(() => ({
      main: app.getBoundingClientRect().bottom,
      header: document.querySelector('header').getBoundingClientRect().top,
      foot: document.querySelector('footer').getBoundingClientRect().bottom,
    }));
    assert.equal(r.main, 874);
    assert.ok(r.header >= 95, String(r.header));
    assert.ok(r.foot <= 874 - 34 && r.foot >= 874 - 40, String(r.foot));
  },
);
test('installable', chromiumOnly, async t => {
  const p = await open(t),
    cdp = await p.context().newCDPSession(p),
    { errors } = await cdp.send('Page.getAppManifest');
  assert.deepEqual(errors, []);
  assert.equal(
    (await cdp.send('Page.getInstallabilityErrors')).installabilityErrors.filter(
      e => !/service|incognito/i.test(e.errorId),
    ).length,
    0,
  );
});
test('an open galaxy does not collect note names for the others', async t => {
  const p = await open(t);
  await p.click('#play');
  await p.evaluate(() => {
    meridian.focusTrack(0);
    window.most = 0;
    setInterval(() => {
      most = Math.max(
        most,
        meridian.look(meridian.tracks[1]).lit.length + meridian.look(meridian.tracks[2]).lit.length,
      );
    }, 50);
  });
  await p.waitForFunction(() => meridian.look(meridian.tracks[0]).lit.length, null, {
    timeout: 9000,
  });
  await wait(p, 5000);
  assert.equal(await p.evaluate(() => most), 0);
  assert.deepEqual(p.problems, []);
});
test('a mix that cannot be stored is mentioned once', async t => {
  const p = await open(t);
  await p.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };
    window.said = [];
    new MutationObserver(() => {
      const s = document.getElementById('status').textContent;
      if (s) said.push(s);
    }).observe(document.getElementById('status'), { childList: true });
  });
  const change = () => p.click('[aria-label="Mute Milky Way"],[aria-label="Unmute Milky Way"]');
  await p.click('#play');
  await wait(p, 1000);
  assert.deepEqual(await p.evaluate(() => said), [], 'nothing to lose yet');
  for (let i = 0; i < 3; i++) {
    await change();
    await wait(p, 1000);
  }
  assert.deepEqual(await p.evaluate(() => said), [
    'Your changes can’t be kept in this browser. Open Songs to back up this mix.',
  ]);
  assert.equal(await p.evaluate(() => meridian.engine.status), 'playing');
});
test('an unsaved mix comes back from a backup', async t => {
  const p = await open(t);
  await p.click('[aria-label="Mute Andromeda"]');
  await p.click('#songs');
  const [file] = await Promise.all([p.waitForEvent('download'), p.click('#backup')]),
    path = await file.path();
  const q = await open(t);
  await q.click('#songs');
  await q.setInputFiles('#backupFile', path);
  await q.waitForSelector('#askBox[open]');
  assert.equal(await q.textContent('#askTitle'), 'Add Slow Bloom too?');
  await q.click('#askYes');
  await q.waitForFunction(() => /Added 1/.test(notice.textContent));
  assert.match(await q.textContent('#notice'), /Added 1 song/);
  await q.click('#savedSongs>div:first-child [aria-label="Play Slow Bloom"]');
  assert.equal(await q.evaluate(() => meridian.tracks[1].mute), true);
  await q.click('#songs');
  await q.setInputFiles('#backupFile', path);
  await wait(q, 300);
  assert.ok(await q.isHidden('#askBox'), 'nothing left to ask');
});
test('music goes on if the background timer fails', async t => {
  const context = await browser.newContext();
  t.after(() => context.close());
  const p = await context.newPage();
  await p.addInitScript(() => {
    const Real = Worker;
    window.Worker = class extends Real {
      constructor() {
        super('/missing-worker.js');
      }
    };
  });
  await p.goto(base);
  await spy(p);
  await p.click('#play');
  await wait(p, 4000);
  const r = await p.evaluate(() => ({
    n: rung.length,
    late: rung.some(x => x.t < x.now),
    last: rung.at(-1).t,
    now: meridian.engine.ctx.currentTime,
    skipped: meridian.engine.clock.skipped,
  }));
  assert.ok(r.n > 10 && !r.late && r.last > r.now - 1.5, JSON.stringify(r));
  assert.equal(r.skipped, 0);
  await p.click('#play');
  const n = await p.evaluate(() => rung.length);
  await wait(p, 800);
  assert.equal(await p.evaluate(() => rung.length), n, 'pausing stops it');
});
test('with reduced motion the galaxy holds still and no comets fly', async t => {
  const p = await open(t, { reducedMotion: 'reduce' }),
    turn = () => p.evaluate(() => document.querySelector('#galaxy canvas').style.transform);
  await p.click('#play');
  const a = await turn();
  await wait(p, 3000);
  assert.equal(await turn(), a);
  const flew = await p.evaluate(() => {
    for (let beat = 0; beat < 400; beat++) {
      meridian.sky.frame(1e6 + beat, 16);
      if (meridian.sky.comet) return true;
    }
    return false;
  });
  assert.equal(flew, false);
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  await wait(p, 1000);
  assert.notEqual(await turn(), a);
});
test('audio that falls behind real time shows in the playback report', async t => {
  const p = await open(t),
    report = () =>
      p.evaluate(() => {
        const b = document.getElementById('reportBox');
        b.ontoggle();
        return document.getElementById('report').textContent;
      });
  await p.click('#play');
  await wait(p, 5600);
  assert.doesNotMatch(await report(), /fell behind/);
  await p.evaluate(() => {
    const { ctx } = meridian.engine,
      g = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'currentTime').get,
      from = g.call(ctx);
    Object.defineProperty(ctx, 'currentTime', {
      configurable: true,
      get: () => from + (g.call(ctx) - from) / 2,
    });
  });
  await wait(p, 10500);
  assert.match(await report(), /audio fell behind, at [45]\d% of real time/);
  assert.match(await report(), /slowest audio: [45]\d%/);
  await p.evaluate(() => {
    delete meridian.engine.ctx.currentTime;
  });
  await wait(p, 10500);
  assert.match(await report(), /audio caught up/);
});
test('a real update installs, and one cut short leaves the old version working', async t => {
  // This server can switch to a second version of the app, to one that fails half way, or to one
  // that still sends some of the old files.
  let version = 1;
  const { files, id } = build(),
    changed = readFileSync('app.js', 'utf8') + '\nglobalThis.updated=true;',
    next = createHash('sha256');
  for (const f of files)
    next.update(f === 'app.js' ? changed : readFileSync(f === './' ? 'index.html' : f));
  const nextId = next.digest('hex').slice(0, 8);
  const site = createServer((q, r) => {
    const path = new URL(q.url, 'http://x').pathname.replace(/\/$/, '/index.html');
    let body;
    if (version === 'broken' && path === '/songs.js') return r.writeHead(500).end();
    try {
      body = readFileSync('.' + path);
    } catch {
      return r.writeHead(404).end();
    }
    if (version !== 1) {
      if (path === '/sw.js') body = String(body).replace(id, nextId);
      if (path === '/app.js' && version !== 'mixed') body = changed;
    }
    r.writeHead(200, { 'content-type': types[path.split('.').pop()] ?? 'text/plain' }).end(body);
  });
  await new Promise(ok => site.listen(0, '127.0.0.1', ok));
  t.after(() => site.close());
  const url = 'http://127.0.0.1:' + site.address().port + '/?offline';
  const context = await browser.newContext();
  t.after(() => context.close());
  const p = await context.newPage(),
    caches = () => p.evaluate(() => window.caches.keys()),
    started = () => p.waitForFunction(() => window.meridian);
  await p.goto(url);
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.click('#songs');
  await p.fill('#songName', 'Kept');
  await p.click('#saveSong');
  const [first] = await caches();
  version = 'broken';
  await p.reload();
  await p.evaluate(() =>
    navigator.serviceWorker
      .getRegistration()
      .then(r => r.update())
      .catch(() => {}),
  );
  await wait(p, 1500);
  await context.setOffline(true);
  await p.reload();
  await started();
  assert.equal(await p.evaluate(() => window.updated), undefined);
  assert.equal(await p.textContent('#title'), 'Kept');
  assert.ok((await caches()).includes(first));
  await context.setOffline(false);
  version = 'mixed';
  await p.evaluate(() =>
    navigator.serviceWorker
      .getRegistration()
      .then(r => r.update())
      .catch(() => {}),
  );
  await wait(p, 1500);
  assert.deepEqual(await caches(), [first], 'a mix of old and new files is not kept');
  version = 2;
  // The browser asks again on every visit. The old copy goes only once the new one is complete.
  for (let i = 0; i < 20 && (await caches()).join() !== first.replace(id, nextId); i++) {
    await p.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()));
    await wait(p, 700);
  }
  assert.deepEqual(await caches(), [first.replace(id, nextId)]);
  await context.setOffline(true);
  await p.reload();
  await started();
  assert.equal(await p.evaluate(() => window.updated), true);
  assert.equal(await p.evaluate(() => meridian.library.list()[0].song.title), 'Kept');
  await p.click('#play');
  await wait(p, 500);
  assert.equal(await p.evaluate(() => meridian.engine.status), 'playing');
});
test('turns asked for at the same moment all happen, one after another', async t => {
  const p = await open(t),
    lands = name => p.waitForFunction(name => showName.textContent === name, name);
  await p.click('#show');
  const press = n =>
    p.evaluate(n => {
      for (let i = 0; i < n; i++)
        dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    }, n);
  await press(3);
  await lands('Whirlpool');
  await press(1);
  await lands('Slow Bloom');
  await press(6);
  await lands('Andromeda');
  await p.waitForFunction(() => !document.getElementById('sky').getAnimations().length);
  assert.equal(await p.textContent('#showName'), 'Andromeda');
  assert.deepEqual(p.problems, []);
});
test('a swipe counts even while the picture is sliding away', async t => {
  const p = await open(t, { w: 402, h: 874, ...phone });
  await p.click('#show');
  const swipe = async () => {
    await p.mouse.move(330, 350);
    await p.mouse.down();
    await p.mouse.move(230, 350, { steps: 3 });
    await p.mouse.up();
  };
  await swipe();
  // Hold the turn at the end of its slide, when the picture has left the right of the screen.
  await p.evaluate(() => {
    for (const a of document.getElementById('sky').getAnimations()) {
      a.pause();
      a.currentTime = 149;
    }
  });
  await swipe();
  await p.waitForFunction(() => showName.textContent === 'Andromeda');
  assert.deepEqual(p.problems, []);
});
test('a busy arrangement replays stored notes, and a light one never does', async t => {
  const p = await open(t),
    look = () =>
      p.evaluate(() => {
        const { notes, store, status, clock } = meridian.engine;
        return {
          stored: store.ready.size,
          mb: store.bytes / 2 ** 20,
          sources: notes.reduce((sum, n) => sum + n.sources.length, 0),
          notes: notes.length,
          status,
          skipped: clock.skipped,
        };
      });
  await p.click('#play');
  await wait(p, 1500);
  assert.equal((await look()).stored, 0);
  await p.evaluate(() => {
    const { engine, tracks } = meridian;
    engine.edit(() => {
      for (const track of tracks) {
        Object.assign(track, { arp: '1', octave: 4, num: 320, den: engine.clock.bpm });
        for (const q of track.planets) q.voice = 25;
      }
    });
  });
  await p.waitForFunction(
    () => meridian.engine.store.ready.size > 20 && !meridian.engine.store.busy,
  );
  await wait(p, 5000);
  const busy = await look();
  t.diagnostic(JSON.stringify(busy));
  assert.equal(busy.status, 'playing');
  assert.ok(busy.mb <= 64 && busy.sources < busy.notes * 1.5, JSON.stringify(busy));
  await p.evaluate(() => meridian.load(meridian.book.preset(0), 0));
  await wait(p, 200);
  assert.equal((await look()).stored, 0, 'let go for a light song');
  assert.deepEqual(p.problems, []);
});
test('a stored note is the same as a live one, for every pitched instrument', async t => {
  const p = await open(t);
  const off = await p.evaluate(async () => {
    const { book } = meridian,
      { Engine } = await import('/audio.js'),
      rate = 48000,
      worst = {};
    const render = async (voice, scale, stored) => {
      const ctx = new OfflineAudioContext(1, 5 * rate, rate),
        engine = new Engine([], { ctx }),
        note = { voice, pitch: 60, scale };
      engine.open();
      if (stored) {
        engine.store.want(new Map([[voice + ':60:' + scale, note]]));
        while (engine.store.busy) await new Promise(resolve => setTimeout(resolve, 5));
        if (!engine.store.ready.size) throw Error('not stored');
      }
      engine.pitched({ out: ctx.destination, sources: [], end: 0 }, voice, 60, 0, scale);
      return (await ctx.startRendering()).getChannelData(0);
    };
    for (let voice = 0; voice < book.instruments.length; voice++) {
      if (book.isDrum(voice)) continue;
      for (const scale of [1, 0.56]) {
        const live = await render(voice, scale, false),
          stored = await render(voice, scale, true);
        let most = 0;
        for (let i = 0; i < live.length; i++) most = Math.max(most, Math.abs(live[i] - stored[i]));
        worst[book.instruments[voice] + ' ' + scale] = most;
      }
    }
    return worst;
  });
  assert.equal(Object.keys(off).length, 74);
  for (const name in off) assert.ok(off[name] < 1e-4, name + ' ' + off[name]);
});
test('music carries on by itself when the sound is taken without warning and given back', async t => {
  const p = await open(t);
  await spy(p);
  await p.click('#play');
  await wait(p, 1500);
  // Freezes the audio clock while the context still says it is running, as Siri does.
  await p.evaluate(() => {
    const { ctx } = meridian.engine,
      clock = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'currentTime').get,
      at = clock.call(ctx);
    let lost = 0;
    window.first = ctx;
    window.giveBack = () => {
      lost = clock.call(ctx) - at;
      frozen = false;
    };
    let frozen = true;
    Object.defineProperty(ctx, 'currentTime', {
      configurable: true,
      get: () => (frozen ? at : clock.call(ctx) - lost),
    });
  });
  const look = () =>
    p.evaluate(() => ({
      label: play.ariaLabel,
      status: meridian.engine.status,
      pos: meridian.engine.pos(meridian.tracks[2].planets[0]),
      notes: rung.length,
      same: meridian.engine.ctx === first,
      skipped: meridian.engine.clock.skipped,
    }));
  await wait(p, 4500);
  const lost = await look();
  assert.equal(lost.status, 'waiting');
  assert.equal(lost.label, 'Resume');
  await p.evaluate(() => giveBack());
  await p.waitForFunction(() => meridian.engine.live, null, { timeout: 5000 });
  const back = await look();
  assert.equal(back.label, 'Pause');
  assert.ok(back.same && back.skipped === 0);
  assert.ok(back.pos - lost.pos < 0.4, 'continues from where it stopped');
  assert.ok(back.notes - lost.notes < 12, 'no burst of notes');
  assert.match(await p.evaluate(() => meridian.engine.log.map(x => x[1]).join()), /audio is back/);
  assert.deepEqual(p.problems, []);
});
test('pausing while the sound is lost stays paused, and returning to the page asks for it back', async t => {
  const p = await open(t);
  await p.click('#play');
  await wait(p, 800);
  await p.evaluate(() => {
    const { ctx } = meridian.engine,
      at = ctx.currentTime;
    window.asked = 0;
    const { suspend } = ctx;
    ctx.suspend = () => (asked++, suspend.call(ctx));
    Object.defineProperty(ctx, 'currentTime', { configurable: true, get: () => at });
  });
  await p.waitForFunction(() => meridian.engine.broken);
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await wait(p, 300);
  assert.equal(await p.evaluate(() => asked), 1);
  assert.equal(await p.evaluate(() => meridian.engine.live), false, 'not until the clock moves');
  await p.evaluate(() => {
    meridian.engine.stop();
    delete meridian.engine.ctx.currentTime;
  });
  await wait(p, 2500);
  assert.equal(await p.evaluate(() => meridian.engine.status), 'paused');
  await p.click('#play');
  await wait(p, 600);
  assert.equal(await p.evaluate(() => meridian.engine.status), 'playing');
  assert.deepEqual(p.problems, []);
});
test('the lock screen is offered every button again when music starts', async t => {
  const p = await open(t);
  await p.evaluate(() => {
    const { mediaSession } = navigator,
      set = mediaSession.setActionHandler;
    window.offered = {};
    mediaSession.setActionHandler = (action, handler) => {
      offered[action] = handler;
      return set.call(mediaSession, action, handler);
    };
  });
  await p.click('#play');
  await p.waitForFunction(() => meridian.engine.live);
  assert.deepEqual(
    await p.evaluate(() =>
      Object.keys(offered)
        .filter(k => offered[k])
        .sort(),
    ),
    ['nexttrack', 'pause', 'play', 'previoustrack', 'stop'],
  );
  const press = action => p.evaluate(action => offered[action](), action);
  await press('nexttrack');
  assert.equal(await p.textContent('#title'), 'Night Ferry');
  await press('previoustrack');
  assert.equal(await p.textContent('#title'), 'Slow Bloom');
  assert.match(await p.evaluate(() => meridian.engine.log.map(x => x[1]).join()), /next song/);
  await press('pause');
  assert.equal(await p.evaluate(() => meridian.engine.status), 'paused');
  assert.deepEqual(p.problems, []);
});
test('the six built-in songs play one after another, go around and explain themselves', async t => {
  const p = await open(t, { w: 402, h: 874, songs: true, ...phone }),
    names = ['Pale Glow', 'Blue Sea', 'Soft Rain', 'Still Sea', 'Slow Bloom', 'Cold Moon'];
  await p.click('#play');
  await p.waitForFunction(() => meridian.engine.live);
  await spy(p);
  for (const name of names) {
    assert.equal(await p.textContent('#title'), name);
    await wait(p, 1500);
    assert.ok(await p.evaluate(() => rung.length > 2), name + ' is heard at once');
    await p.click('#title');
    const about = await p.textContent('#pieces');
    assert.ok(!/undefined|NaN/.test(about) && (await p.textContent('#aboutMood')).length > 20);
    assert.equal(/Muted/.test(about), name === 'Soft Rain');
    await p.click('#keyGuide form button');
    await p.evaluate(() => (rung.length = 0));
    await p.click('#next');
  }
  assert.equal(await p.textContent('#title'), 'Pale Glow');
  assert.deepEqual(p.problems, []);
});
test('a visit from before the new built-in songs keeps changed music and drops untouched old songs', async t => {
  const [bloom, ferry] = [0, 1].map(classic),
    visit = (song, start, edited, previous) =>
      open(t, {
        songs: true,
        storage: {
          'meridian.v3.main': '[1]',
          'meridian.v3.working': JSON.stringify({
            v: 1,
            song,
            start,
            edited,
            previous,
            volume: 40,
          }),
        },
      }),
    text = (p, id) => p.textContent(id);
  const plain = await visit(ferry, 1, false);
  assert.equal(await text(plain, '#title'), 'Pale Glow');
  assert.deepEqual(
    [await text(plain, '#prev'), await text(plain, '#next')],
    ['Cold Moon', 'Blue Sea'],
  );
  assert.equal(await plain.inputValue('#volume'), '40');
  const mine = await visit({ ...bloom, bpm: 91 }, 0, true, { song: ferry, start: 1 });
  assert.equal(await text(mine, '#title'), 'Slow Bloom');
  assert.equal(await mine.evaluate(() => meridian.engine.clock.bpm), 91);
  // Restart returns to it, not to the new song that took its number.
  await mine.click('#reset');
  assert.equal(await text(mine, '#title'), 'Slow Bloom');
  await mine.reload();
  await wait(mine, 300);
  assert.equal(await text(mine, '#title'), 'Slow Bloom');
  await mine.click('#songs');
  assert.match(await text(mine, '#undoSong'), /Slow Bloom|Night Ferry/);
  for (const p of [plain, mine]) assert.deepEqual(p.problems, []);
});
test('an older Meridian in another tab cannot replace the open song', async t => {
  const older = title =>
      JSON.stringify({ v: 2, song: { ...classic(0), title }, start: 0, edited: true, volume: 40 }),
    legacy = 'meridian.v3.working',
    p = await open(t, { storage: { [legacy]: older('From before') } });
  assert.equal(await p.textContent('#title'), 'From before');
  // The older one writes its own song as it closes.
  await p.evaluate(([key, song]) => localStorage.setItem(key, song), [legacy, older('Old tab')]);
  await p.reload();
  await wait(p, 300);
  assert.equal(await p.textContent('#title'), 'From before');
  // And going back to it finds what it left.
  assert.equal(await p.evaluate(key => localStorage[key], legacy), older('Old tab'));
  assert.deepEqual(p.problems, []);
});
test('iPhone and iPad play through a media element unless told otherwise', async t => {
  const iPhone =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1',
    Mac =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Safari/605.1.15',
    uses = async (options, touches) => {
      const p = await open(t, options);
      // Safari's engine on a computer reports no touch screen, even when it stands in for an iPad.
      if (touches) {
        await p.addInitScript(
          n => Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => n }),
          touches,
        );
        await p.reload();
        await wait(p, 250);
      }
      return p.evaluate(() => [meridian.engine.element, route.checked].join());
    };
  assert.equal(await uses({ ...phone, userAgent: iPhone }), 'true,false');
  assert.equal(await uses({ userAgent: Mac }, 5), 'true,false', 'an iPad');
  assert.equal(await uses({ userAgent: Mac }), 'false,false');
  assert.equal(
    await uses({ userAgent: iPhone, storage: { 'meridian.v3.route': 'direct' } }),
    'false,false',
  );
});
test('music waits in place when the phone pauses the media element, and goes on with it', async t => {
  const p = await open(t, { storage: { 'meridian.v3.route': 'element' } }),
    status = () => p.evaluate(() => meridian.engine.status),
    pos = () => p.evaluate(() => meridian.engine.pos(meridian.tracks[2].planets[0]));
  await p.click('#play');
  await p.waitForFunction(() => meridian.engine.live);
  await wait(p, 800);
  await p.evaluate(() => meridian.engine.player.pause());
  await p.waitForFunction(() => meridian.engine.status === 'waiting');
  const at = await pos();
  await wait(p, 900);
  assert.equal(await pos(), at);
  assert.equal(await p.getAttribute('#play', 'aria-label'), 'Resume');
  // Not waited for: some browsers never say that it has begun.
  await p.evaluate(() => void meridian.engine.player.play());
  await p.waitForFunction(() => meridian.engine.live);
  // Paused by the listener, then by the app itself once the last notes fade.
  await p.click('#play');
  await wait(p, 300);
  assert.equal(await status(), 'paused');
  await p.click('#play');
  await wait(p, 500);
  assert.equal(await status(), 'playing');
  assert.deepEqual(p.problems, []);
});
test('battery saver leaves at least two screen refreshes between frames, and is remembered', async t => {
  const p = await open(t, { w: 402, h: 874, songs: true, ...phone }),
    // The shortest time between frames. A slow computer may take longer than this by itself.
    gap = () =>
      p.evaluate(async () => {
        const { sky } = meridian,
          { frame } = sky,
          times = [];
        sky.frame = (...args) => (times.push(document.timeline.currentTime), frame(...args));
        await new Promise(done => setTimeout(done, 1500));
        sky.frame = frame;
        return times.length > 5 ? Math.min(...times.slice(1).map((t, i) => t - times[i])) : 0;
      });
  assert.equal(await p.isChecked('#saver'), false);
  await p.click('#play');
  await wait(p, 800);
  await p.evaluate(() => saver.click());
  await wait(p, 200);
  assert.ok((await gap()) >= 27);
  await p.click('#show');
  await wait(p, 500);
  assert.ok((await gap()) >= 27, 'in the visualizer too');
  await p.reload();
  await wait(p, 300);
  assert.equal(await p.isChecked('#saver'), true);
  assert.deepEqual(p.problems, []);
});
test('the screen stays on only while music plays in the visualizer', async t => {
  const p = await open(t);
  await p.evaluate(() => {
    window.held = 0;
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: {
        request: async () => {
          held++;
          const lock = { release: async () => (held--, lock.onrelease?.()) };
          return lock;
        },
      },
    });
  });
  const holds = n => p.waitForFunction(n => held === n, n, { timeout: 3000 });
  await p.click('#show');
  await wait(p, 300);
  await holds(0);
  await p.keyboard.press('Escape');
  await p.click('#play');
  await p.waitForFunction(() => meridian.engine.live);
  await holds(0);
  await p.click('#show');
  await holds(1);
  await p.evaluate(() => meridian.engine.stop());
  await holds(0);
  await p.evaluate(() => meridian.engine.start());
  await holds(1);
  await p.keyboard.press('Escape');
  await holds(0);
  assert.deepEqual(p.problems, []);
});
test('planets wait for late speakers, so a note lights up when it is heard', async t => {
  const p = await open(t);
  // AirPlay can hold sound for about two seconds.
  await p.evaluate(() => {
    AudioContext.prototype.getOutputTimestamp = function () {
      return { contextTime: Math.max(0, this.currentTime - 2), performanceTime: performance.now() };
    };
    const { engine } = meridian,
      { ring } = engine;
    window.due = [];
    engine.ring = function (planet, at, ...rest) {
      due.push({ planet, at });
      return ring.call(this, planet, at, ...rest);
    };
  });
  await p.click('#play');
  await p.waitForFunction(() => meridian.engine.live);
  await wait(p, 1000);
  assert.equal(
    await p.evaluate(() => meridian.engine.shown() === meridian.engine.began),
    true,
    'nothing moves until the first note is heard',
  );
  await wait(p, 4000);
  assert.ok(Math.abs((await p.evaluate(() => meridian.engine.lag)) - 2) < 0.1);
  // Each planet that lit up did so two seconds after its note left Meridian.
  const late = await p.evaluate(() => {
    const { engine, look } = meridian,
      offset = engine.ctx.currentTime - performance.now() / 1000;
    return due
      .map(({ planet, at }) => look(planet).flash / 1000 + offset - at)
      .filter(s => s > 1.5 && s < 2.5);
  });
  assert.ok(late.length > 3 && late.every(s => Math.abs(s - 2) < 0.35), late.join());
  // A change and a pause leave the picture where it was.
  const moved = await p.evaluate(() => {
    const { engine, tracks } = meridian,
      angle = () => engine.clock.seen(tracks[1].planets[5], engine.shown()),
      before = angle();
    engine.edit(() => (tracks[1].mute = true));
    const edited = angle();
    engine.stop();
    return [edited - before, angle() - before];
  });
  assert.ok(
    moved.every(turns => Math.abs(turns) < 0.02),
    moved.join(),
  );
  assert.deepEqual(p.problems, []);
});
test('a wide window lines up like the phone and never draws more than it can', async t => {
  for (const [w, h] of [
    [2370, 1220],
    [1440, 820],
    [1024, 640],
  ]) {
    const p = await open(t, { w, h, deviceScaleFactor: 2 }),
      see = () =>
        p.evaluate(() => {
          const box = id => document.getElementById(id).getBoundingClientRect(),
            { sky, app } = { sky: document.getElementById('sky'), app: box('app') },
            footer = document.querySelector('footer').getBoundingClientRect(),
            rows = meridian.tracks
              .map(x => meridian.look(x).box.getBoundingClientRect())
              .filter(r => r.height);
          return {
            pixels: sky.width * sky.height,
            rows: rows.length,
            stacked: rows.every((r, i) => !i || r.top >= rows[i - 1].bottom - 1),
            centered: rows.every(r => Math.abs(r.left + r.right - app.width) < 3),
            floor: app.bottom - footer.bottom,
          };
        });
    const all = await see();
    assert.ok(all.pixels <= 3.1e6, all.pixels + ' at ' + w);
    assert.ok(
      all.rows === 3 && all.stacked && all.centered && all.floor >= 12,
      JSON.stringify(all),
    );
    await p.evaluate(() => meridian.focusTrack(0));
    await wait(p, 200);
    assert.equal((await see()).rows, 1);
    // The dashed ring of a silent planet goes around it.
    await p.click('#voices button:nth-child(4)');
    const off = await p.evaluate(() => {
      const button = document.querySelector('#voices button:nth-child(4)'),
        ring = getComputedStyle(button, ':after'),
        b = button.getBoundingClientRect(),
        i = button.querySelector('.planet').getBoundingClientRect(),
        size = parseFloat(ring.width);
      return [
        b.x + parseFloat(ring.left) + size / 2 - i.x - i.width / 2,
        b.y + parseFloat(ring.top) + size / 2 - i.y - i.height / 2,
      ].map(Math.abs);
    });
    assert.ok(Math.max(...off) < 3.5, w + ' ' + off);
    assert.deepEqual(p.problems, []);
    await p.context().close();
  }
});
test('every menu closes from its top corner, even scrolled to the end', async t => {
  for (const [w, h] of [
    [402, 700],
    [320, 568],
    [844, 390],
    [1280, 800],
  ]) {
    const p = await open(t, { w, h, songs: true, ...(w < 900 ? phone : {}) });
    for (const [id, inside] of [
      ['title', -1],
      ['songs', -1],
      ['help', -1],
      ['mix', 0],
      ['chanceBtn', 0],
    ]) {
      await p.evaluate(i => meridian.focusTrack(i), inside);
      await p.click('#' + id);
      const place = () =>
        p.evaluate(() => {
          const menu = document.querySelector('dialog[open]'),
            m = menu.getBoundingClientRect(),
            x = menu.querySelector('.close').getBoundingClientRect(),
            above = document.elementFromPoint(x.x + x.width / 2, x.y + x.height / 2);
          return [x.top - m.top, m.right - x.right, !!above.closest('.close')];
        });
      const start = await place();
      await p.evaluate(() => (document.querySelector('dialog[open]').scrollTop = 1e6));
      await wait(p, 60);
      const end = await place(),
        where = id + ' at ' + w;
      for (const [top, right, free] of [start, end])
        assert.ok(top >= 0 && top < 30 && right >= 0 && right < 30 && free, where);
      await p.click('dialog[open] .close');
      assert.equal(await p.locator('dialog[open]').count(), 0, where);
    }
    assert.deepEqual(p.problems, []);
    await p.context().close();
  }
});

// Records the notes of one planet, with everything else silent.
const solo = (page, change) =>
  page.evaluate(change => {
    const { engine: e, tracks } = meridian,
      [q] = tracks[0].planets,
      { ring } = e;
    e.edit(() => {
      for (const track of tracks) for (const p of track.planets) p.on = p === q;
      Object.assign(q, { chance: 100, period: 8 }, change);
      e.clock.place(q, 0.99);
    });
    window.played = [];
    e.ring = function (p, t, hit, step, ...rest) {
      played.push({ t, hit, at: step.at, shift: step.shift, pitches: step.pitches });
      return ring.call(this, p, t, hit, step, ...rest);
    };
  }, change);
const TOP_ANCHOR = '7',
  INSTRUMENT = '11';
test('a long arpeggio follows the tempo and carries on after a pause', async t => {
  const p = await open(t);
  // Glass bells play a note on each beat, for six beats.
  await solo(p, { voice: 4, arp: INSTRUMENT });
  await p.click('#play');
  const count = n => p.waitForFunction(n => played.length >= n, n, { timeout: 9000 });
  await count(2);
  await p.evaluate(() => {
    const { engine: e, tracks } = meridian;
    e.edit(() => (tracks[0].num = 2));
  });
  // Pause once the third note has sounded.
  await p.waitForFunction(
    () => played.some(n => n.at === 8 && n.t < meridian.engine.ctx.currentTime),
    null,
    { timeout: 9000 },
  );
  await p.click('#play');
  await wait(p, 400);
  await p.click('#play');
  await p.waitForFunction(() => played.some(n => n.at === 20), null, { timeout: 9000 });
  const r = await p.evaluate(() => ({ played, bpm: meridian.engine.clock.bpm }));
  const run = new Map(r.played.map(n => [n.at, n.t]));
  // The orbits glide on for a moment after a pause, so a note may pass in silence.
  for (const at of [0, 4, 8, 16, 20]) assert.ok(run.has(at), 'note at ' + at);
  assert.ok(Math.abs(run.get(20) - run.get(16) - 30 / r.bpm) < 1e-3, 'a beat is now half as long');
  assert.deepEqual(p.problems, []);
});
test('a quick planet starts its arpeggio over, and slow sounds go on to the next step', async t => {
  const p = await open(t);
  await solo(p, { voice: 0, period: 1, arp: TOP_ANCHOR });
  await p.click('#play');
  await wait(p, 5000);
  const quick = (await p.evaluate(() => played)).slice(0, -4).map(n => n.at);
  assert.ok(quick.length > 8);
  quick.forEach((at, i) => assert.equal(at, i % 4));
  await p.evaluate(() => {
    const { engine: e, tracks } = meridian;
    e.edit(() => Object.assign(tracks[0].planets[0], { voice: 17, arp: '11' }));
    played.length = 0;
  });
  await wait(p, 6000);
  const slow = (await p.evaluate(() => played)).map(n => n.pitches[0]);
  assert.ok(slow.length > 5);
  slow.slice(4).forEach((n, i) => assert.equal(n, slow[i]));
  assert.equal(new Set(slow).size, 4);
  // A pad that has made way for the next note does not pile up.
  const held = await p.evaluate(() => {
    const { ctx, notes } = meridian.engine;
    return notes.filter(n => n.start < ctx.currentTime && n.end > ctx.currentTime).length;
  });
  assert.ok(held <= 3, String(held));
  assert.deepEqual(p.problems, []);
});
test('short notes are let go, and volume changes do not bring them back', async t => {
  const p = await open(t);
  const [tail, whole] = await p.evaluate(async () => {
    const { book } = meridian,
      { Engine } = await import('/audio.js');
    const render = async arp => {
      const song = book.preset(0),
        ctx = new OfflineAudioContext(1, 48000 * 2, 48000),
        tracks = song.parts.map((x, i) => {
          const tr = { ...x, index: i };
          tr.planets = x.notes.map((n, j) => ({ ...n, track: tr, index: j, on: !i && !j }));
          return tr;
        }),
        [q] = tracks[0].planets,
        e = new Engine(tracks, { ctx });
      // One step of a pluck bass, with its echo far below what is measured.
      Object.assign(q, { voice: 18, arp, period: 16, phase: 0.9999, n: 48 });
      e.clock.bpm = 60;
      e.clock.reset();
      e.open();
      e.clock.t0 = 0.05;
      e.schedule(0, 0.2);
      e.setPlanet(q, 1);
      const wave = (await ctx.startRendering()).getChannelData(0);
      return wave.slice(48000).reduce((most, x) => Math.max(most, Math.abs(x)), 0);
    };
    return [await render('11'), await render('0')];
  });
  assert.ok(tail < whole / 50, tail + ' ' + whole);
});
test('planets can have their own arpeggio and pattern, or follow their galaxy', async t => {
  const p = await open(t, { w: 402, h: 812, ...phone }),
    planet = i => p.evaluate(i => meridian.capture().parts[0].notes[i], i),
    menu = (i, name) => p.getByLabel(new RegExp('^Planet ' + i + ' .* ' + name + '$'));
  await p.evaluate(() => meridian.focusTrack(0));
  await p.click('#mix');
  assert.equal(await p.locator('#arp option').count(), 12);
  assert.equal(await p.locator('#octave option').count(), 13);
  assert.equal(await p.locator('#octave option').last().textContent(), 'Random');
  assert.ok(await p.isHidden('#movesRow'));
  await p.selectOption('#octave', { label: 'Odd spark' });
  assert.ok(await p.isHidden('#movesRow'), 'only an arpeggio gives a choice');
  await p.selectOption('#arp', { label: 'Up' });
  await p.selectOption('#moves', 'note');
  await p.click('#mixer form button');
  await p.click('#chanceBtn');
  await more(p);
  assert.equal(await menu(2, 'arpeggio').locator('option').first().textContent(), 'Same as galaxy');
  await menu(2, 'arpeggio').selectOption({ label: 'Top anchor' });
  await menu(2, 'octave pattern').selectOption({ label: 'Swell' });
  await menu(2, 'pattern moves with').selectOption('note');
  assert.ok(await menu(1, 'pattern moves with').isHidden());
  const own = await planet(1);
  assert.deepEqual([own.arp, own.octave, own.eachNote], ['7', 12, true]);
  assert.equal((await planet(0)).arp, null);
  await p.click('#chanceDialog form button');
  await p.click('#mix');
  assert.match(await p.textContent('#ownMoves'), /^Planet 2 moves in its own way/);
  await p.reload();
  await wait(p, 300);
  assert.deepEqual(await planet(1).then(n => [n.arp, n.octave, n.eachNote]), ['7', 12, true]);
  assert.equal(await p.evaluate(() => meridian.tracks[0].eachNote), true);
  // Arrows follow each note of the arpeggio.
  await p.evaluate(() => {
    meridian.focusTrack(0);
    const q = meridian.look(meridian.tracks[0].planets[0]);
    let heard = q.heard;
    window.arrows = [];
    Object.defineProperty(q, 'heard', { get: () => heard, set: n => arrows.push((heard = n)) });
  });
  await p.click('#play');
  await p.waitForFunction(() => arrows.length > 5, null, { timeout: 9000 });
  assert.deepEqual(p.problems, []);
});
test('timing shows how far a planet has moved, and goes back', async t => {
  const p = await open(t),
    began = p.locator('#chanceRows > div').nth(1).locator('.began').first(),
    where = () =>
      p.evaluate(() => {
        const q = meridian.tracks[0].planets[1];
        return { turn: q.pos % 1, early: q.early };
      }),
    start = await where();
  await p.evaluate(() => meridian.focusTrack(0));
  await p.click('#chanceBtn');
  await more(p);
  assert.ok(await began.isHidden());
  const press = way => p.click('[aria-label^="' + way + ', Planet 2 "]');
  await press('Later ▸');
  assert.equal(await began.textContent(), 'Now ¼ beat later than the start · back to start');
  for (let i = 0; i < 3; i++) await press('◂ Earlier');
  assert.match(await began.textContent(), /^Now ½ beat earlier/);
  await p.reload();
  await wait(p, 300);
  assert.equal((await where()).early, 0.5);
  await p.evaluate(() => meridian.focusTrack(0));
  await p.click('#chanceBtn');
  await more(p);
  await began.click();
  assert.ok(await began.isHidden());
  const back = await where();
  assert.ok(Math.abs(back.turn - start.turn) < 1e-9 && back.early === 0);
  await p.click('#chanceDialog form button');
  // Dragging counts too, even while the music plays.
  await p.click('#play');
  await wait(p, 600);
  const spot = await p.evaluate(() => {
    const { look, tracks, layout } = meridian,
      box = document.querySelector('#app').getBoundingClientRect(),
      own = look(tracks[0].planets[1]),
      { places } = layout();
    const [x, y] = [places[0].x, places[0].y];
    return { x: own.x, y: own.y, cx: x, cy: y, left: box.x, top: box.y };
  });
  const quarter = { x: spot.cx - (spot.y - spot.cy), y: spot.cy + (spot.x - spot.cx) };
  await p.mouse.move(spot.x + spot.left, spot.y + spot.top);
  await p.mouse.down();
  await p.mouse.move(quarter.x + spot.left, quarter.y + spot.top, { steps: 6 });
  await wait(p, 300);
  await p.mouse.up();
  const { early } = await where(),
    { period } = await p.evaluate(() => meridian.capture().parts[0].notes[1]);
  assert.ok(early > 0 && early < period / 4 + 0.1, early + ' of ' + period);
  assert.deepEqual(p.problems, []);
});
test('Celestials starts with volume and hit chance, and names what is changed under More', async t => {
  const p = await open(t, { w: 402, h: 812, ...phone }),
    row = p.locator('#chanceRows > div').first(),
    summary = row.locator('summary');
  await p.evaluate(() => meridian.focusTrack(0));
  await p.click('#chanceBtn');
  assert.equal(await row.locator('input[type=range]:visible').count(), 2);
  assert.equal(await row.locator('.oct:visible, .choice:visible').count(), 0);
  await summary.click();
  await row.getByText('Later ▸').click();
  await p.getByLabel(/^Planet 1 .* arpeggio$/).selectOption({ label: 'Top anchor' });
  // A new sound rebuilds the page, and the section stays open.
  await p.getByLabel('Planet 1 sound').selectOption({ label: 'Harp' });
  assert.ok(await row.locator('.oct').first().isVisible());
  await summary.click();
  assert.equal(await row.locator('.changes').textContent(), 'Timing · Arpeggio');
  assert.ok(await row.locator('.changes').isVisible());
  await summary.click();
  await p.click('#chanceDialog form button');
  await p.click('#chanceBtn');
  assert.ok(await row.locator('.oct').first().isHidden(), 'closed again next time');
  assert.deepEqual(p.problems, []);
});
test('every instrument is in the sound menus once, and shows its name', async t => {
  const p = await open(t);
  await p.evaluate(() => meridian.focusTrack(0));
  await p.click('#chanceBtn');
  const offered = await p
    .getByLabel('Planet 1 sound')
    .evaluate(menu => [...menu.options].map(o => [+o.value, o.text]));
  assert.deepEqual(
    offered.sort(([a], [b]) => a - b),
    instruments.map((name, id) => [id, name]),
  );
  assert.deepEqual(p.problems, []);
});
test('an arranged song breaks down, drops on the beat, and can be set free', async t => {
  const p = await open(t, { w: 402, h: 874, ...phone }),
    text = id => p.textContent(id);
  assert.equal(await text('#arrange'), 'Arrange off', 'built-in songs play as they were made');
  assert.equal(await text('#loopLabel'), 'Loop in');
  await p.click('#songs');
  await p.click('#createSong');
  assert.equal(await text('#arrange'), 'Arrange on');
  await p.waitForFunction(() => document.querySelector('#loopLabel').textContent === 'Main in');
  await spy(p);
  // Go to just before the first drop of a form that has one.
  const beat = await p.evaluate(() => {
    const { engine: e, form, tracks } = meridian;
    let seed = 1,
      drop;
    for (; !drop; seed++) {
      e.form = new form.Form({ seed, bpm: e.clock.bpm, beat: e.clock.total });
      // As the app does, before anything asks where the planets are headed.
      e.form.follow(tracks, e.clock);
      drop = e.form.round(0).parts.find(part => part.lands);
    }
    e.edit(() => {
      const beat = e.form.from + drop.at;
      for (const track of tracks) for (const q of track.planets) e.clock.place(q, 0.3);
      e.clock.total = beat - 6;
    });
    // The drop has moved to where the kick comes around.
    window.dropAt = e.form.from + e.form.round(0).parts.find(part => part.lands).at;
    rung.length = 0;
    return dropAt;
  });
  await p.waitForFunction(
    beat => meridian.engine.clock.beatAt(meridian.engine.now()) > beat + 0.5,
    beat,
    { timeout: 25000 },
  );
  const together = await p.evaluate(() => {
    const t = meridian.engine.clock.timeOf(dropAt);
    // A planet that is almost due comes in by itself, up to half a beat later.
    const half = 30 / meridian.engine.clock.bpm;
    return new Set(rung.filter(n => n.t > t - 0.002 && n.t < t + half + 0.002).map(n => n.p)).size;
  });
  assert.ok(together >= 2, together + ' planets on the drop');
  const due = await p.evaluate(() => {
    const { engine: e } = meridian,
      t = e.clock.timeOf(dropAt),
      [kick] = e.form.planetsOf('kick').sort((a, b) => a.period - b.period),
      turns = e.clock.at(kick, t);
    return Math.abs(turns - Math.round(turns)) * kick.period;
  });
  assert.ok(due < 0.02, 'the kick is due by itself: ' + due);
  await p.click('#arrange');
  assert.equal(await text('#arrange'), 'Arrange off');
  assert.equal(await p.evaluate(() => meridian.engine.form), null);
  await p.click('#arrange');
  assert.equal(
    await p.evaluate(
      () => meridian.engine.form.at(meridian.engine.clock.beatAt(meridian.engine.now())).name,
    ),
    'Main',
  );
  const saved = await p.evaluate(() => meridian.capture());
  assert.ok(saved.arranged && saved.seed > 0);
  await p.reload();
  await wait(p, 300);
  assert.equal(await text('#arrange'), 'Arrange on', 'remembered with the song');
  assert.deepEqual(p.problems, []);
});
test('music plays on while a song is renamed', async t => {
  const p = await open(t, { w: 402, h: 812, ...phone, storage: { [KEY]: fixture() } }),
    boxes = [];
  p.on('dialog', d => {
    boxes.push(d.message());
    d.dismiss();
  });
  await spy(p);
  await p.click('#play');
  await wait(p, 800);
  await p.click('#songs');
  await p.click('[aria-label="Rename V3 Night Ferry"]');
  const before = await p.evaluate(() => rung.length);
  await wait(p, 4000);
  const r = await p.evaluate(() => ({
    notes: rung.length,
    status: meridian.engine.status,
    skipped: meridian.engine.clock.skipped,
  }));
  assert.ok(r.notes > before + 10, before + ' → ' + r.notes);
  assert.deepEqual([r.status, r.skipped, boxes], ['playing', 0, []]);
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('[aria-label="Play V3 Night Ferry"]').count(), 1);
  assert.deepEqual(p.problems, []);
});
test('a page that is given older code fetches everything again, once', async t => {
  // This server sends the old build.js until the page has been loaded a number of times.
  let pages = 0,
    staleFor = 1;
  const site = createServer((q, r) => {
    const path = new URL(q.url, 'http://x').pathname.replace(/\/$/, '/index.html');
    if (path === '/index.html') pages++;
    let body;
    try {
      body = readFileSync('.' + path);
    } catch {
      return r.writeHead(404).end();
    }
    if (path === '/build.js' && pages <= staleFor) body = "export const BUILD = 'older';";
    r.writeHead(200, {
      'content-type': types[path.split('.').pop()] ?? 'text/plain',
      'cache-control': 'no-store',
    }).end(body);
  });
  await new Promise(ok => site.listen(0, '127.0.0.1', ok));
  t.after(() => site.close());
  const url = 'http://127.0.0.1:' + site.address().port + '/';
  for (const [stale, why] of [
    [1, 'loaded again, and whole'],
    [Infinity, 'older code that keeps coming does not send it around forever'],
    [0, 'nothing to do'],
  ]) {
    const context = await browser.newContext();
    t.after(() => context.close());
    const p = await context.newPage();
    pages = 0;
    staleFor = stale;
    await p.goto(url);
    await wait(p, 2500);
    assert.equal(pages, stale ? 2 : 1, why);
    assert.ok(await p.evaluate(() => !!globalThis.meridian));
  }
});
test('new songs are one tap away on the main page', async t => {
  const p = await open(t, { w: 402, h: 874, ...phone }),
    title = () => p.textContent('#title');
  await p.click('#explore');
  const first = await title();
  assert.equal(await p.evaluate(() => meridian.engine.status !== 'paused'), true);
  assert.equal(await p.textContent('#arrange'), 'Arrange on');
  await p.click('#explore');
  await wait(p, 200);
  assert.ok((await title()) !== 'Slow Bloom' && first !== 'Slow Bloom');
  // The arrows still lead back to the songs that are kept there.
  await p.click('#next');
  assert.equal(await title(), 'Slow Bloom');
  await p.evaluate(() => meridian.focusTrack(0));
  assert.ok(await p.isHidden('#explore'));
  assert.deepEqual(p.problems, []);
});
test('chords can be heard, changed and taken away, and are saved', async t => {
  const p = await open(t, { w: 402, h: 874, ...phone }),
    line = () => p.textContent('#chordLine');
  await p.click('#title');
  assert.match(await line(), /^One chord throughout/);
  assert.ok(await p.isDisabled('#oneChord'));
  await p.click('#newChords');
  const chords = await line();
  assert.match(chords, /^[A-G][♯♭]?[m°]?( → [A-G][♯♭]?[m°]?)+ · /);
  await p.click('#keyGuide form button');
  // The bass follows, and the melody stays.
  const heard = await p.evaluate(() => {
    const { engine: e, tracks } = meridian,
      { loop, bars } = e.harmony,
      at = loop.findIndex(c => c.step !== 0) * bars * 4 + 1,
      [low] = [...tracks[1].planets].sort((a, b) => a.n - b.n),
      t = e.clock.timeOf(at);
    return [
      e.noteAt(low, t) !== low.n,
      e.noteAt(tracks[0].planets[0], t) === tracks[0].planets[0].n,
    ];
  });
  assert.deepEqual(heard, [true, true]);
  await p.click('#play');
  await wait(p, 6000);
  assert.equal(await p.evaluate(() => meridian.engine.status), 'playing');
  await p.reload();
  await wait(p, 300);
  await p.click('#title');
  assert.equal(await line(), chords);
  await p.click('#oneChord');
  assert.match(await line(), /^One chord/);
  assert.equal(await p.evaluate(() => meridian.capture().chords), null);
  assert.deepEqual(p.problems, []);
});
test('new songs play on through chords, answers and surprises', async t => {
  const p = await open(t);
  await p.evaluate(() => {
    const { book, change } = meridian;
    let song;
    do song = book.composeSong();
    while (!song.chords || !song.answers || song.daring < 0.5);
    change({ ...song, bpm: 150 }, 0, true);
  });
  await p.click('#play');
  for (let i = 0; i < 12; i++) {
    await wait(p, 1500);
    if (i === 5) await p.evaluate(() => meridian.engine.edit(() => {}));
  }
  const r = await p.evaluate(() => ({
    status: meridian.engine.status,
    skipped: meridian.engine.clock.skipped,
    notes: meridian.engine.notes.length,
  }));
  assert.deepEqual([r.status, r.skipped], ['playing', 0]);
  assert.ok(r.notes < 120, String(r.notes));
  assert.deepEqual(p.problems, []);
});
test('pads swell, hold and fade at a level that sits with the others', async t => {
  const p = await open(t);
  const heard = await p.evaluate(async () => {
    const { book } = meridian,
      { Engine } = await import('/audio.js'),
      rate = 24000,
      out = {};
    const play = async (voice, pitch) => {
      const ctx = new OfflineAudioContext(1, rate * 7, rate),
        tracks = book.preset(0).parts.map((x, i) => {
          const track = { ...x, index: i };
          track.planets = x.notes.map((n, j) => ({ ...n, track, index: j }));
          return track;
        }),
        engine = new Engine(tracks, { ctx });
      engine.clock.reset();
      engine.open();
      engine.pitched({ out: ctx.destination, sources: [], end: 0 }, voice, pitch, 0, 1);
      const wave = (await ctx.startRendering()).getChannelData(0),
        level = (from, to) => {
          const part = wave.slice(from * rate, to * rate);
          return Math.sqrt(part.reduce((sum, x) => sum + x * x, 0) / part.length);
        };
      return [
        level(0, 0.05),
        level(1, 2),
        level(6.6, 7),
        wave.reduce((most, x) => Math.max(most, Math.abs(x)), 0),
      ];
    };
    const names = [
      'Dusk pad',
      'Saw pad',
      'Square pad',
      'Triangle pad',
      'Sweep pad',
      'Choir pad',
      'Solar wind',
      'Android choir',
      'Star static',
      'Pulsar',
    ];
    for (const name of names)
      out[name] = await Promise.all([48, 60, 72].map(n => play(book.instruments.indexOf(name), n)));
    return out;
  });
  const { 'Dusk pad': usual, ...pads } = heard;
  for (const [name, notes] of Object.entries(pads))
    notes.forEach(([start, middle, end, peak], i) => {
      const [, level] = usual[i];
      assert.ok(start < middle * 0.4, name + ' swells in');
      assert.ok(middle > level * 0.35 && middle < level * 2, name + ' ' + middle / level);
      assert.ok(end < 1e-3 && peak < 0.4, name + ' ends, and never bursts');
    });
  assert.deepEqual(p.problems, []);
});
test('long names fit on small phones, and nothing below them moves', async t => {
  for (const [w, h] of [
    [320, 568],
    [402, 874],
  ]) {
    const p = await open(t, { w, h, ...phone }),
      measure = title =>
        p.evaluate(title => {
          const song = meridian.book.composeSong();
          meridian.change({ ...song, title }, 0, true);
          const e = document.querySelector('#title');
          const text = document.createRange();
          text.selectNodeContents(e);
          const spare = e.parentElement.clientWidth - text.getBoundingClientRect().width;
          const size = parseFloat(getComputedStyle(e).fontSize);
          return [
            spare >= 1 || spare + ' at ' + size,
            e.getBoundingClientRect().height,
            size >= 14,
          ];
        }, title),
      [, usual] = await measure('Soft Rain');
    for (const title of ['Twenty-One Moonlit Orchids', 'Lighthouse on the Moon'])
      assert.deepEqual(await measure(title), [true, usual, true], title);
    assert.deepEqual(p.problems, []);
  }
});
