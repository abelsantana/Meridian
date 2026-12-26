// The Songs page: new songs, saved songs, and backups.
import { composeSong } from '../compose.js';
import { Namer } from '../names.js';
import { Decks } from '../decks.js';
import { preset } from '../songs.js';
import { memory, KEYS } from './storage.js';
import { el, make } from './dom.js';
import { capture, engine, library, mix } from './session.js';
import { say } from './status.js';
import { builtIn, isOpen, mainSongs, originOf, presetsOn, setPresetsOn } from './songlist.js';
import { ask } from './ask.js';
import { bringBack, change, describe } from './arrangement.js';
import { showTitle } from './focus.js';
import { remember } from './working.js';

function notice(text, bad = false) {
  el.notice.textContent = text;
  el.notice.dataset.bad = bad;
}
// Runs a library action and explains the real reason if it fails.
function attempt(action) {
  try {
    action();
  } catch (e) {
    const reasons = {
      QuotaExceededError: 'Storage is full. Delete a song or back up first.',
      SecurityError:
        'This browser is not letting Meridian store songs. You can still play, and back up this mix.',
    };
    notice(reasons[e.name] ?? e.message, true);
  }
}
const count = (n, thing) => n + ' ' + thing + (n === 1 ? '' : 's');

el.songs.onclick = () => {
  el.songName.value = mix.title;
  notice('');
  el.undoSong.hidden = !mix.previous;
  if (mix.previous) el.undoSong.textContent = 'Bring back ' + mix.previous.song.title;
  listSongs();
  el.songSheet.showModal();
  el.songSheet.scrollTop = 0;
};
el.songSheet.addEventListener('close', showTitle);

function play(song, origin, unsaved) {
  change(song, origin, unsaved);
  el.songSheet.close();
  if (engine.status !== 'playing') engine.start();
}
const namer = new Namer();
let decks = new Decks();
try {
  decks = new Decks(JSON.parse(memory.get(KEYS.decks)));
} catch {}
// On the Songs page, and on the main page for anyone who just wants to look around.
el.createSong.onclick = el.explore.onclick = () => {
  let taken = [];
  attempt(() => (taken = library.list().map(s => s.title)));
  const song = composeSong(Math.random, { taken, namer, decks });
  memory.set(KEYS.decks, JSON.stringify(decks));
  play(song, originOf(song), true);
};
el.undoSong.onclick = () => {
  bringBack();
  el.songSheet.close();
};
el.saveSong.onclick = () =>
  attempt(() => {
    mix.title = library.save(capture(), el.songName.value);
    el.songName.value = mix.title;
    showTitle();
    mix.start = originOf(capture());
    mix.edited = false;
    describe();
    remember();
    listSongs();
    notice('Saved ' + mix.title + '.');
  });

// ---- The list -----------------------------------------------------------
function listSongs() {
  el.savedSongs.replaceChildren();
  attempt(() => {
    const songs = library.list(),
      lost = songs.filter(s => s.why).length;
    if (library.rescued) {
      library.rescued = false;
      notice(
        'The saved list was unreadable. The original was set aside on this device and a new list started.',
        true,
      );
    }
    el.savedSongs.append(...songs.map(savedRow), ...builtIn.map(builtInRow));
    if (lost && !el.notice.textContent)
      notice(
        count(lost, 'saved song') + ' can’t be opened. The data is kept and included in backups.',
        true,
      );
  });
}
// The star that puts a song on the main page, or takes it off.
function starButton(name, on, toggle) {
  const label = name + ' on the main page',
    star = make('button', { className: 'star', textContent: on ? '★' : '☆', ariaLabel: label });
  star.setAttribute('aria-pressed', on);
  star.onclick = () =>
    attempt(() => {
      if (on && mainSongs().length < 2)
        return notice('Keep at least one song on the main page.', true);
      toggle(!on);
      listSongs();
      notice(name + (on ? ' is off the main page.' : ' is on the main page.'));
      el.savedSongs.querySelector('[aria-label="' + CSS.escape(label) + '"]')?.focus();
    });
  return star;
}
function builtInRow(i) {
  const name = preset(i).title,
    on = presetsOn(),
    star = starButton(name, on.includes(i), yes =>
      setPresetsOn(yes ? [...on, i] : on.filter(j => j !== i)),
    ),
    open = make('button', { textContent: name, ariaLabel: 'Play ' + name });
  open.onclick = () => play(preset(i), i);
  return make('div', {}, star, open, make('small', { textContent: 'Built in' }));
}
// `raw` is the stored entry. `why` says what is wrong with one that cannot be opened.
function savedRow({ raw, song, why, replaced }) {
  const name = song?.title ?? (typeof raw?.title === 'string' ? raw.title : 'Untitled'),
    star = starButton(name, !!raw?.main, on => library.feature(raw, on)),
    open = make('button', {
      textContent: why ? name + ' · can’t be opened (' + why + ')' : name,
      ariaLabel: 'Play ' + name,
    }),
    rename = make('button', { textContent: 'Rename', ariaLabel: 'Rename ' + name }),
    remove = make('button', { textContent: 'Delete', ariaLabel: 'Delete ' + name });
  star.disabled = open.disabled = rename.disabled = !!why;
  open.onclick = () => {
    play(song, originOf(song));
    if (replaced)
      say(
        replaced +
          (replaced > 1 ? ' sounds are' : ' sound is') +
          ' not in this version, so Meridian plays instead.',
      );
  };
  rename.onclick = async () => {
    const wanted = await ask({ question: 'Rename song', yes: 'Rename', value: name });
    if (wanted === null) return;
    attempt(() => {
      const title = library.rename(raw, wanted);
      if (title && isOpen(name)) {
        mix.start = { ...mix.start, near: originOf({ title }).near };
        remember();
      }
      listSongs();
      if (title) notice('Renamed to ' + title + '.');
    });
  };
  remove.onclick = async () => {
    const sure = await ask({
      question: 'Delete ' + name + '?',
      detail: 'This can’t be undone.',
      yes: 'Delete',
    });
    if (!sure) return;
    attempt(() => {
      library.remove(raw);
      if (!mainSongs().length) setPresetsOn(builtIn);
      listSongs();
      notice('Deleted ' + name + '.');
    });
  };
  return make('div', {}, star, open, rename, remove);
}

// ---- Backups ------------------------------------------------------------
el.backup.onclick = () =>
  attempt(() => {
    let text;
    try {
      text = library.backup(capture(), mix.edited);
    } catch {
      // Storage is blocked, so the open mix is all there is.
      text = JSON.stringify({ app: 'Meridian', format: 1, songs: [capture()] });
    }
    const file = new File([text], 'meridian-songs.json', { type: 'application/json' }),
      phone = matchMedia('(pointer:coarse)').matches;
    if (phone && navigator.canShare?.({ files: [file] })) {
      navigator.share({ files: [file] }).catch(() => {});
      return;
    }
    const link = make('a', { href: URL.createObjectURL(file), download: file.name });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    notice('Backup created.');
  });
el.restore.onclick = () => el.backupFile.click();
el.backupFile.onchange = async () => {
  const file = el.backupFile.files[0];
  el.backupFile.value = '';
  if (!file) return;
  const text = await file.text();
  attempt(() => restore(text));
};
function restore(text) {
  const { added, already, unreadable } = library.restore(text),
    open = library.openMix(text);
  const report = total => {
    listSongs();
    notice(
      'Added ' +
        count(total, 'song') +
        '.' +
        (already ? ' ' + already + ' already here.' : '') +
        (unreadable ? ' ' + unreadable + ' could not be read.' : ''),
      unreadable > 0,
    );
  };
  report(added);
  if (!open) return;
  ask({
    question: 'Add ' + open.title + ' too?',
    detail: 'It was open and unsaved when this backup was made.',
    yes: 'Add it',
  }).then(sure => {
    if (!sure) return;
    attempt(() => {
      library.save(open, open.title);
      report(added + 1);
    });
  });
}
