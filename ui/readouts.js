// The numbers: tempos, Beat Lock and the time until the loop repeats.
import { ratioOf } from '../core.js';
import { el } from './dom.js';
import { clock, engine, mix, tracks } from './session.js';
import { look } from './looks.js';

export function showRates() {
  el.match.setAttribute('aria-pressed', mix.matched);
  el.match.textContent = 'Beat Lock ' + (mix.matched ? 'on' : 'off');
  el.ensemble.querySelector('output').textContent = clock.bpm;
  for (const track of tracks) {
    const { readout } = look(track),
      rate = clock.rate(track);
    readout.textContent = Math.round(rate * 10) / 10;
    readout.dataset.unit = (mix.matched && ratioOf(track)?.[2]) || 'BPM';
    readout.title = rate.toFixed(3) + ' BPM';
  }
}

const MINUTE = 60,
  HOUR = 3600,
  DAY = 86400,
  pad = n => String(n).padStart(2, '0');
let counted;
export function countdown(now) {
  // An arranged song counts down to its next part, and any other to where its loop repeats.
  const next = engine.form?.at(clock.beatAt(now)).next,
    left = Math.ceil(next ? clock.timeOf(next.start) - now : clock.remaining(now)),
    showing = left + (next?.name ?? '');
  if (showing === counted) return;
  counted = showing;
  el.loop.textContent =
    (left >= DAY ? Math.floor(left / DAY) + 'd ' : '') +
    (left >= HOUR ? pad(Math.floor(left / HOUR) % 24) + ':' : '') +
    pad(Math.floor(left / MINUTE) % 60) +
    ':' +
    pad(left % 60);
  const label = next
    ? next.name + ' in'
    : (clock.cycle * 60) / clock.bpm >= HOUR
      ? 'Realigns in'
      : 'Loop in';
  if (el.loopLabel.textContent !== label) el.loopLabel.textContent = label;
}
