// Starts Meridian. Each part of the interface is a module in ui/, and importing it sets it up.
import * as core from './core.js';
import * as form from './form.js';
import * as harmony from './harmony.js';
import * as movement from './movement.js';
import { composeSong } from './compose.js';
import * as songs from './songs.js';
import { capture, engine, library, mix, page, tracks } from './ui/session.js';
import { look } from './ui/looks.js';
import { layout } from './ui/layout.js';
import { sky } from './ui/background.js';
import { dressSky } from './ui/stage.js';
import { focusTrack } from './ui/focus.js';
import { change, load, recall } from './ui/arrangement.js';
import { showVolume } from './ui/rack.js';
import { showState } from './ui/player.js';
import { setScale } from './ui/harmonies.js';
import { moveSong } from './ui/songinfo.js';
import './ui/celestials.js';
import './ui/songsheet.js';
import './ui/touch.js';
import './ui/help.js';
import './ui/menus.js';

if (!recall()) load(songs.preset(0), 0);
showVolume();
showState();
dressSky();

const local = ['localhost', '127.0.0.1'].includes(location.hostname);
if (!local || location.search === '?offline')
  navigator.serviceWorker?.register('sw.js').catch(() => {});

// For the console and the browser tests.
globalThis.meridian = {
  engine,
  tracks,
  core,
  movement,
  form,
  harmony,
  book: { ...songs, composeSong },
  library,
  capture,
  load,
  change,
  focusTrack,
  setScale,
  moveSong,
  layout,
  look,
  sky,
  get state() {
    return { ...mix, ...page };
  },
};
