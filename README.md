# Meridian

An intergalactic generative music sequencer. Three galaxies, 18 planets, and 27 synthesized instruments turn orbital motion into music.

A music box you play by moving planets. Each pass through the gold line gives a planet a chance to sound. Drag it to change when it plays, change its orbit's tempo with the galaxy controls, or let a few passes go by in silence.

**Abel Santana and ChatGPT (Dot)** developed Meridian together. [The project history](HISTORY.md) records the musical ideas, design choices, and implementation.

## Credit for commercial use

**Noncommercial use is free and credit is optional.** If you sell or monetize a fork, app or service incorporating Meridian, use **Based on Meridian**. For commercial music or media, use **Made with Meridian**. Include [the project link](https://github.com/abelsantana/Meridian) where supported. No royalties are due. See the [custom terms](LICENSE) for placements and examples.

## Play

[How to play Meridian](GUIDE.md) for a first beat, instrument controls, harmony examples and saving songs.

Serve this directory with any static web server. With Python 3 installed, run the following from the repository root.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [Meridian V3](http://127.0.0.1:8000/) and press **Play**. The [V1 music box](http://127.0.0.1:8000/versions/v1/) and [V2 galaxy picker](http://127.0.0.1:8000/versions/v2/) are preserved separately. No build step, additional packages, samples or API keys are required.

## A first experiment

1. Start *Night Ferry*. Leave Whirlpool on **Steady** so you can hear the pulse.
2. Choose **Milky Way → Hit chance → Loose**. The fastest notes now leave gaps.
3. Choose **Andromeda → Hit chance → Sparse**. The outer bass planet still plays on every pass.
4. Bring Whirlpool down to **Loose**. The kick stays steady while the hi-hat plays on roughly 55% of crossings.
5. Open **Songs** and save the mix before changing pieces.

Each galaxy has six independent percentages. At 0% a planet skips every automatic hit. At 100% it plays on every unmuted crossing. One decision covers the whole arpeggio. The loop timer tracks the return of all 18 positions, so the performance can sound different each time.

## Controls

- **Notes & sounds** edits individual notes, scales, arpeggios and 27 synthesized instruments. Randomize picks new pitches within the chosen scale.
- **Ensemble key** under the title opens the harmony guide. Set ensemble key changes the reference. Transpose all moves pitched planets together, preserving intervals and skipping percussion.
- **Ensemble BPM** changes all tempos proportionally. Each galaxy also has its own tempo, volume and mute.
- **Songs** generates fresh arrangements and stores favorites in this browser on this origin. Saved songs include probabilities. The exact sequence of random hits varies. Clearing browser data removes saves. A local copy and a hosted copy have separate libraries.

Playback pauses when the tab is hidden. The static files use Canvas and Web Audio. The project does not upload songs or fetch recordings.

## Development

The entry point is `index.html`. Load the scripts in their existing order. `music.js` handles the orbits, synthesis, playback and controls. `harmony.js` handles key comparison and transposition. `songs.js` handles generation and local storage. Keep instrument IDs stable for existing saves.

Run `node --test tests/*.test.cjs` with Node 18 or newer. For a browser check, try the first experiment, save, reload and confirm that each slider returns to its own setting.
