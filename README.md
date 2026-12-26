# ![Meridian · Play the sky](docs/meridian.svg)

<p align="center"><strong>Simple enough to relax with. Deep enough to compose with. Generative by nature. Looping by design.</strong></p>

<p align="center"><a href="https://abelsantana.github.io/Meridian/">Play now</a> · <a href="GUIDE.md">How to play</a> · <a href="#on-your-phone">On your phone</a> · <a href="HISTORY.md">Project history</a></p>

Meridian is a generative music box you play by moving planets. Press **Play** and watch the golden line above each sun. Every time a planet crosses that meridian, it gets a chance to sound. Drag one a little farther along its orbit and listen for the change.

![Pale Glow in Meridian V3.1. The gold Milky Way carries the melody, violet Andromeda plays bass and harmony, and turquoise Whirlpool keeps the beat.](docs/ensemble.jpg)

## Play in your browser

**[Open Meridian](https://abelsantana.github.io/Meridian/)** and press **Play**. There is nothing to install.

To run your own copy, download or clone the repository. From its root folder, run this command with Python 3 installed.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Then open [your local copy](http://127.0.0.1:8000/). No build step, accounts or API keys required.

**Want to just listen?** Tap **✦ New sky** to generate a fresh song that builds, breaks down and drops by itself. Tap **Visualizer** to let the controls fade away. Tap the sky to bring them back.

## Make it yours

1. **Move a note.** Open **Milky Way**. Tap a planet to hear it, then drag it to change when it plays. The other galaxies keep going.
2. **Make space.** Open **Celestials** and lower one planet’s **Hit chance** to 50%. It keeps the same orbit but plays on roughly half its crossings. Some notes come in pairs. Others leave long gaps.
3. **Keep the mix.** Tap **Done → Songs**, name your arrangement and choose **Save on this device**. The next performance can still surprise you.

<p align="center">
  <img src="docs/orbit.jpg" width="31%" alt="Milky Way with the circle of fifths around its rim and its six planets below">
  <img src="docs/sound.jpg" width="31%" alt="Celestials with an instrument, volume and hit chance for each planet">
  <img src="docs/songs.jpg" width="31%" alt="Songs with New sky, Save on this device and backup controls">
</p>

Try **Harmonies** to change the scale or build an arpeggio. Leave **Beat Lock** on to keep the galaxies moving in time, or switch it off and let their tempos drift apart. The [playing guide](GUIDE.md) covers instrument choices, timing controls and song settings.

## The music of the spheres

> *Chance introduces variation.*  
> *Mathematics provides structure.*  
> *Musical theory guides the harmony.*

The countdown tracks when all 18 planets return to their starting positions. Even then, the notes you hear may be different. Each planet gets a fresh chance to play on every pass.

**New sky** writes calm, steady or quick songs. It chooses notes, instruments and rhythms from a set of musical rules. Web Audio synthesizes all 46 instruments on your device. No recordings, remote generation services or AI models are involved in playback.

## On your phone

**iPhone and iPad.** Open [Meridian](https://abelsantana.github.io/Meridian/) in Safari and choose **Share → Add to Home Screen**. Keep **Open as Web App** enabled. After the first successful load, Meridian can work offline.

**Android.** Open the same link in Chrome, tap **⋮ → Add to Home screen**, then **Install app**. Meridian opens full screen and works offline, like it does on iPhone. It has not been tested on an Android phone yet.

**Back up your songs before switching on iPhone.** Safari and the Home Screen app keep separate libraries. Use **Songs → Back up songs** in one and **Restore backup** in the other. Clearing browser data can erase local saves.

Music keeps playing with the phone locked or in another app, and the lock screen can pause it and change songs. This was [tested on an iPhone 17](tests/IPHONE.md). Other phones may differ. To make a charge last, see [Save battery](GUIDE.md#save-battery).

<details>
<summary><strong>Development · Audio engine, source files and tests</strong></summary>

No build step and no runtime dependencies.

| Files | Hold |
| --- | --- |
| `core.js` | Scales, chords, spelling, transposition, loop length and the transport. No browser access |
| `movement.js` | Arpeggios and octave patterns, for a galaxy or a planet |
| `form.js` | Arrangements: which planets play in each part, and where drops land |
| `harmony.js` | Chords: how they are chosen, and how the bass and Andromeda follow them |
| `names.js` | Names for new songs |
| `waves.js` | Synth sounds made from saw, square and triangle waves, moving filters, FM, ring modulation and tuned noise |
| `presets.js` | The six built-in songs |
| `songs.js` | The song format, checks and the saved library |
| `compose.js` | The rules that **New sky** writes songs with |
| `balance.js` | How busy a new song may be, its main feature and who rests |
| `decks.js` | The sounds of new songs, dealt like cards so that they don't repeat |
| `pads.js` | Pad songs, where long sounds answer the melody |
| `words.js` | Descriptions of songs and galaxies |
| `steer.js` | How planets hurry or slow down to be on the meridian for every note |
| `audio.js` | Instruments, look-ahead scheduling, interruptions and output protection |
| `notestore.js` | Notes rendered ahead for busy arrangements, within a memory limit |
| `art.js`, `sky.js` | The painted galaxies and planets, and the moving galaxy, stars and comets |
| `app.js` | Starts everything in `ui/` |
| `index.html`, `style.css` | The page and its styles |
| `sw.js`, `build.js` | The offline copy, and the check that an update is whole |

The interface is one module for each job. Imports run one way, from the last row to the first, and a test keeps it so.

| In `ui/` | Hold |
| --- | --- |
| `dom.js`, `storage.js`, `status.js`, `pens.js` | Small helpers |
| `session.js` | The open song and the engine, with nothing about how they look |
| `looks.js` | Colors, buttons and drawings for each galaxy and planet, found with `look()` |
| `layout.js`, `background.js`, `backdrop.js`, `orbits.js`, `stage.js` | Drawing. `stage.js` runs the frames |
| `readouts.js`, `names.js`, `songlist.js`, `key.js`, `working.js` | What is shown and kept about the open song |
| `editing.js`, `focus.js`, `rack.js`, `arrangement.js`, `browse.js` | Changing notes, galaxies and songs |
| `harmonies.js`, `octaves.js`, `celestials.js`, `songinfo.js`, `songsheet.js`, `help.js` | One module for each page |
| `movement.js`, `timing.js`, `ask.js` | Movement menus, moved timing and questions |
| `menus.js` | The close button in every menu |
| `visualizer.js`, `player.js`, `touch.js` | The visualizer, playback and gestures |

Keep instrument IDs stable for existing saves. Notes are scheduled 0.3 seconds ahead on the audio clock, or 6 seconds when the page is hidden. Drawing never decides when a note sounds.

```sh
npm test              # Node 22 or newer, nothing to install
npm install && npx playwright install chromium
npm run test:browser  # BROWSER=webkit uses Safari's engine
npm run format        # keeps the code in one style
npm run stamp         # after changing any app file, before committing
```

</details>

## How it began

It started with an open invitation to ChatGPT: build anything you want. The first experiment put six planets around a single sun. Could a few simple rules of motion make music worth listening to?

Meridian’s developer shaped it through listening and playtesting. ChatGPT helped develop V1 through V3, and Claude helped develop V3.1 through V4.1. Read the [project history](HISTORY.md) or explore the original [V1 music box](versions/v1/) and [V2 galaxy picker](versions/v2/).

*Born from curiosity. Built through collaboration. Brought to life by you.*

## Credit for commercial use

**Noncommercial use is free and credit is optional.** If you sell or monetize a fork, app or service incorporating Meridian, use **Based on Meridian**. For commercial music or media, use **Made with Meridian**. Include [the project link](https://github.com/abelsantana/Meridian) where supported. No royalties are due. See the [custom terms](LICENSE) for placements and examples.
