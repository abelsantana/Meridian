// Help, and the playback report inside it.
import { el } from './dom.js';
import { memory, KEYS } from './storage.js';
import { clock, engine } from './session.js';
import { pace } from './stage.js';

const installed = !!(navigator.standalone || matchMedia('(display-mode:standalone)').matches);
document.documentElement.classList.toggle('installed', installed);

const sections = [...el.guide.querySelectorAll('details')];
el.help.onclick = () => {
  for (const section of sections) section.open = false;
  el.guide.showModal();
  el.guide.scrollTop = 0;
};
// One section at a time. The heading that was tapped stays where it is on the screen.
el.guide.addEventListener('click', e => {
  const heading = e.target.closest('summary'),
    chosen = heading?.parentElement;
  if (!chosen || chosen.open) return;
  e.preventDefault();
  const top = () => heading.getBoundingClientRect().top,
    before = top();
  for (const section of sections) section.open = section === chosen;
  el.guide.scrollTop += top() - before;
});

// ---- Playback report ----------------------------------------------------
function storedNotes() {
  const { store } = engine;
  if (!store?.ready.size) return '';
  return ' · stored notes: ' + store.ready.size + ', ' + Math.round(store.bytes / 2 ** 20) + ' MB';
}
function showReport() {
  const { ctx } = engine,
    time = ms => new Date(ms).toTimeString().slice(0, 8),
    session = navigator.audioSession?.type ?? 'not supported';
  el.route.checked = engine.element;
  el.report.textContent = [
    [
      'Meridian test version',
      installed ? 'installed app' : 'browser tab',
      innerWidth + '×' + innerHeight + ' of ' + screen.width + '×' + screen.height,
    ].join(' · '),
    navigator.userAgent,
    'Audio: ' +
      (ctx ? ctx.state + ', ' + ctx.sampleRate + ' Hz' : 'not started') +
      ' · player state: ' +
      engine.status,
    'Audio session: ' +
      session +
      ' · output: ' +
      (engine.element ? 'media element' : 'direct') +
      ' · media controls: ' +
      ('mediaSession' in navigator ? 'supported' : 'not supported'),
    'Sound delay: ' + engine.lag.toFixed(2) + ' s · drawing: ' + pace(),
    'Offline copy: ' +
      (navigator.serviceWorker?.controller ? 'ready' : 'not active') +
      ' · hits skipped: ' +
      clock.skipped +
      ' · slowest audio: ' +
      Math.round(engine.slowest * 100) +
      '% of real time' +
      storedNotes(),
    '',
    ...engine.log.map(([ms, text]) => time(ms) + '  ' + text),
  ].join('\n');
}
el.reportBox.ontoggle = showReport;
el.route.onchange = () => {
  const playing = engine.wanted;
  engine.element = el.route.checked;
  memory.set(KEYS.route, engine.element ? 'element' : 'direct');
  engine.stop();
  if (engine.ctx) engine.close();
  if (playing) engine.start();
  showReport();
};
el.copyReport.onclick = () =>
  navigator.clipboard.writeText(el.report.textContent).then(
    () => (el.copyReport.textContent = 'Copied'),
    () => getSelection().selectAllChildren(el.report),
  );
