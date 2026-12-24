# Meridian

An intergalactic generative music sequencer. Three galaxies, 18 planets, and 27 synthesized instruments turn orbital motion into music.

A music box you play by moving planets. Each pass through the golden meridian gives a planet a chance to sound. Drag it to change when it plays, change its orbit's tempo with the galaxy controls, or let a few passes go by in silence.

**Abel Santana** directs Meridian. **ChatGPT (Dot)** developed V1 to V3 with him, and **Claude** developed V3.1 with him. [The project history](HISTORY.md) records the musical ideas, design choices, and implementation.

## Credit for commercial use

**Noncommercial use is free and credit is optional.** If you sell or monetize a fork, app or service incorporating Meridian, use **Based on Meridian**. For commercial music or media, use **Made with Meridian**. Include [the project link](https://github.com/abelsantana/Meridian) where supported. No royalties are due. See the [custom terms](LICENSE) for placements and examples.

## Play

[How to play Meridian](GUIDE.md) for a first beat, instrument controls, harmony examples and saving songs.

Serve this directory with any static web server. With Python 3 installed, run the following from the repository root.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [Meridian V3.1](http://127.0.0.1:8000/) and press **Play**. The [V1 music box](http://127.0.0.1:8000/versions/v1/) and [V2 galaxy picker](http://127.0.0.1:8000/versions/v2/) are preserved separately. No build step, additional packages, samples or API keys are required.

## A first experiment

1. Start *Night Ferry*. Leave Whirlpool on **Steady** so you can hear the pulse.
2. Choose **Milky Way → Celestials → Loose**. The fastest notes now leave gaps.
3. Choose **Andromeda → Celestials → Sparse**. The outer bass planet still plays on every pass.
4. Bring Whirlpool down to **Loose**. The kick stays steady while the hi-hat plays on roughly 55% of crossings.
5. Open **Songs** and save the mix before changing pieces.

Each galaxy has six independent percentages. At 0% a planet skips every automatic hit. At 100% it plays on every unmuted crossing. One decision covers the whole arpeggio. The loop timer tracks the return of all 18 positions, so the performance can sound different each time.

## Controls

- **Harmonies** set the scale, individual notes, arpeggios, octave shifts and octave patterns. Randomize picks new pitches within the chosen scale.
- **The key** under the title follows your galaxies. Tap it to move the whole song higher or lower. Every interval stays the same, drums are skipped, and one tap returns to where the song began.
- **Ensemble BPM** changes all tempos proportionally. Each galaxy also has its own volume, mute and tempo. With **Beat Lock** on, galaxies step through musical ratios from ¼× to 4× the ensemble tempo and stay lined up. With it off, any BPM is allowed.
- **Visualizer** fills the screen with the galaxies. Tap a galaxy to open it and swipe through the others like a carousel. Tap the sky for play, song skip, volume and exit. The song and galaxy names sit in a corner. It all fades after a few seconds, and **Keep names** leaves the names on.
- **Songs** generates fresh arrangements and stores favorites in this browser on this origin. Songs can be renamed, deleted, backed up to a file and restored. Meridian also remembers the mix you have open. Saved songs include probabilities. The exact sequence of random hits varies. Clearing browser data removes saves. A local copy and a hosted copy have separate libraries.

- **Arrows** change the song on the main page and the galaxy inside one. The name of what comes next is under each arrow.
- **Dials:** each rim is one four-beat bar. A soft trail goes around at the galaxy's tempo and every note leaves a fading dash where it fell. An open melody or bass galaxy also shows the circle of fifths around the edge, with its scale slightly brighter, and each note glows as it plays.
- **Moving sky:** the galaxy turns once every 64 beats and pulses with the kick. Each planet has its own star, which twinkles when it plays, and a comet passes now and then. The sky rests when the music is paused, and a switch under Help turns it off.
- **About this song:** tap the title for the song's mood and a line about each galaxy's part. Every title Meridian can invent has its own hand-written scene, and each galaxy's line is chosen by the sounds it is playing.
- **Celestials** set each planet's sound (27 synthesized instruments), volume, octave and hit chance, and nudges its orbit by a quarter beat, including from the keyboard.

Playback continues when the tab is hidden where the browser allows it. The static files use Canvas and Web Audio. The project does not upload songs or fetch recordings.

## Install on a phone

Meridian can run as an installed app and works without a connection after the first visit. It needs an HTTPS address. On iPhone, open that address in Safari, tap **Share → Add to Home Screen** and keep **Open as Web App** on. The Home Screen app and Safari keep separate song lists, so move songs with **Songs → Back up songs** and **Restore backup**.

Locked-screen playback depends on iOS and has not yet been confirmed on a real iPhone. [The device checklist](tests/IPHONE.md) covers what to try.

## Development

No build step and no runtime dependencies.

| File | Holds |
| --- | --- |
| `core.js` | Scales, chords, spelling, transposition, loop length and the transport. No browser access |
| `songs.js` | Presets, generation, the song format, checks and the saved library |
| `audio.js` | Instruments, look-ahead scheduling, interruptions and output protection |
| `sky.js` | The turning galaxy, stars and comets, and how they follow the music |
| `words.js` | Descriptions of songs and galaxies |
| `art.js` | The painted galaxies behind the orbits |
| `app.js` | Controls, drawing, touch, storage and phone integration |
| `sw.js` | The offline copy |

Keep instrument IDs stable for existing saves. Notes are scheduled 0.3 seconds ahead on the audio clock, or 6 seconds when the page is hidden. Drawing never decides when a note sounds.

```sh
npm test              # Node 22 or newer, nothing to install
npm install && npx playwright install chromium
npm run test:browser
npm run stamp         # after changing any app file, before committing
```
