# How Meridian grew

Meridian began on December 23, 2026, when its developer took a short break and invited ChatGPT to build anything it wanted. ChatGPT chose a question. Could a few orbital rules produce music worth listening to?

The developer played each version, described what he heard, and shaped the instrument through feature requests and hands-on feedback. ChatGPT proposed the orbital concept, wrote the original pieces, designed the interface, implemented the code, and ran development checks. The credits below record who brought each idea into the conversation. The GitHub import date may differ from the original development date.

## V1 · Orbital Music Box

ChatGPT built six orbits around a sun. Each crossing of the golden meridian triggered a synthesized note. The developer could drag a planet, mute a voice or change the tempo. ChatGPT wrote three pieces with different orbital periods.

| Piece | Starting key | BPM |
| --- | --- | ---: |
| Slow Bloom | D major | 78 |
| Night Ferry | A minor | 62 |
| Sun Dogs | G major | 114 |

The developer asked to preserve this version. The original files are in [versions/v1](versions/v1).

## V2 · Galaxies

| Idea or observation | Where it came from | What ChatGPT built |
| --- | --- | --- |
| New timbres, six planets in each galaxy and a loop timer | The developer | Three switchable galaxies, a per-planet mixer and a countdown based on orbital periods |
| A galaxy control that was difficult to tap on a phone | The developer’s playtesting | A visible Galaxy label and a correction to the overlapping touch area |
| Pick notes, use a scale, randomize or arpeggiate | The developer | A note editor, eight scales, scale-based randomization and three arpeggio directions |
| More low end, vibraphone and drums alongside Meridian and marimba | The developer | Deep bass, vibraphone, kick, snare, hi-hat and low tom |

The final V2 files are in [versions/v2](versions/v2).

## V3 · Ensemble

The developer asked how the galaxies differed. ChatGPT proposed letting them perform together. The developer encouraged the idea and ChatGPT built the three-track view. Milky Way carries the melody, Andromeda supplies bass and harmony, and Whirlpool sets the pulse. These are starting roles. Any planet can play any instrument.

| Addition | Idea and musical direction | Implementation by ChatGPT |
| --- | --- | --- |
| Separate tempos | The developer wanted individual and ensemble BPM controls with buttons | Ratio-preserving master tempo, press-and-hold controls, and a fix for double advancement while zoomed in |
| Harmony guide | The developer asked which scales fit and shared examples from his phone | Separate readouts for scale overlap and active pitches, including arpeggios |
| Ensemble key | The developer supplied the two-action design and asked to preserve custom voicings | Reference-only changes, interval-preserving transposition, range checks and preset key restoration |
| Per-planet hit chance | The developer noticed the innermost hi-hat played too often | Independent probability on each Whirlpool crossing with Steady, Loose and Sparse presets |
| New ensembles | The developer wanted entirely new songs beyond the presets | Generated orbits, pitches, timbres and rhythms. ChatGPT also added browser-local favorites and a one-step return to the previous mix |
| Instrument sets | The developer requested Rhodes-style and acoustic pianos, vibes, xylophone, woodblock and a percussion kit | 27 synthesized sounds, two six-voice sets and stable instrument IDs |
| Probability across the ensemble | The developer asked for Whirlpool’s randomizer in every galaxy | Separate hit chances for all 18 planets. The new presets leave room in the melody and keep the bass grounded |
| Standalone repository | The developer asked to preserve the work and credit the ideas | Portable V3 source, earlier playable versions, a guide and repeatable probability tests |

## V3.1 · Reliability

Two independent audits of V3, one by ChatGPT and one by Claude, found timing, storage and phone problems. The developer set the priorities: musical fidelity, creative freedom, reliable playback, iPhone use and a small footprint. Claude implemented the release from the brief that the developer supplied.

| Addition | What changed |
| --- | --- |
| Look-ahead transport | Orbits are calculated on the audio clock, so notes no longer depend on screen refresh |
| Interruptions | Playback freezes and resumes in place instead of piling up missed notes |
| Song safety | Every song is checked before it loads. Damaged entries are kept aside, and songs can be backed up |
| Harmony | Diatonic arpeggio chords, reversible transposition and flats where the key calls for them |
| Phones | A layout that fits short and landscape screens, larger touch areas and an installable offline app |

## V3.1 · A living sky

The developer then played each build on his iPhone and directed the redesign from what he saw and heard. Claude designed the details and wrote the code.

| Addition | Idea and direction | What Claude built |
| --- | --- | --- |
| Visual style | The developer supplied a mockup, then asked for quieter controls and a distant background | Painted galaxies, new typography, slimmer controls and drawn icons |
| Six planets | The developer asked for six distinct planets shared by every galaxy, colored to suit each sun | Six drawn worlds with a palette for each galaxy |
| Beat Lock | The developer wanted galaxy tempos that fit together, and kept the in-between speeds | Musical ratios lined up on a shared bar |
| Planet volume and octaves | The developer asked for both, with patterns, random moves and a way to see them | Per-planet volume, octave patterns and fading arrows |
| Celestials and Harmonies | The developer named the pages and divided sound from harmony | Two reorganized pages, with a duplicate key menu removed |
| Moving sky | The developer asked for a galaxy that spirals to the tempo, twinkling stars and a rare comet | A sky driven by the same hits and beat as the orbits |
| Dials | The developer asked what the rims could teach. Claude proposed a rhythm dial and a ring of notes. The developer chose the circle of fifths | A one-bar rhythm trail and a circle of fifths that lights as it plays |
| Visualizer | The developer proposed the mode, the carousel and what it shows | Tap, swipe and fade controls with the names in a corner |
| Main page songs | The developer wanted favorites to move through while listening | Starred songs with arrows and swipes |
| Song scenes | The developer asked for a mood for each song without boilerplate | Scenes and galaxy lines, written by Claude |
| Wordmark | The developer and ChatGPT designed it, with a golden meridian running through the name | Placed in the header, Songs, Help, Celestials, Harmonies and the visualizer |
| Help | The developer supplied the text and the brief | The guided Help page, with its facts checked against the code |
| Six new built-in songs | The developer generated, shaped and chose Pale Glow, Blue Sea, Soft Rain, Still Sea, Slow Bloom and Cold Moon | An order with the most contrast from song to song, and new descriptions |
| New sky | The developer wanted quicker songs for getting work done, more variation and quieter cymbals | Calm, steady and quick songs with their own movement, built on ChatGPT’s V3 rules |
| Save battery | The developer asked for lower power use and advice for getting the most from a charge | A Battery saver switch, smaller pictures on phones, a screen that can sleep while paused and a Help section |
| Desktop | The developer tested on a large screen over AirPlay and asked for the phone’s layout and a bigger galaxy | One set of controls for every screen, faster drawing in wide windows and planets that wait for late speakers |
| App icon | The developer supplied the artwork | Full-size versions for iPhone and Android |

## V3.2 · Movement

The developer supplied the octave patterns, the arpeggio orders, the settings for each instrument and the rules for notes that overlap. Claude worked out the details with the developer and wrote the code.

| Addition | Idea and direction | What Claude built |
| --- | --- | --- |
| Octave patterns | The developer supplied eight more | Patterns that move with each crossing or, as the developer asked, with each note |
| Arpeggios | The developer supplied the orders and a default for every instrument | Seven new orders and an Instrument default, planned from the orbit so they follow the tempo and carry on after a pause |
| Movement for each planet | The developer asked for arpeggios and patterns on single planets | A choice on each planet that follows its galaxy until it is changed |
| A shorter Celestials page | The developer asked to see only volume and hit chance at first | A More section for each planet that names what was changed inside |
| New sky uses everything | The developer wanted casual listeners to hear every feature without setting it up | New songs that draw on every instrument, arpeggio and octave pattern |
| Songs with room to breathe | The developer heard that too much at once sounds busy, and suggested starting with some planets muted | One main feature for each song, a limit on its fullest bar and planets that start switched off |
| Arrangements | The developer proposed automatic muting with intros, breakdowns, builds and drops, and asked for a switch | Song forms worked out from the beat, drops that land together, and an Arrange switch saved with each song |
| Room for the riff | The developer listened, found the changes too quick and the drums too sparse, and set out a structure with Main at its heart | Longer Mains between every change, a riff that can be counted on and a kick that rarely leaves |
| Songs that start at once | The developer noticed that listeners decide within about ten seconds | New songs that open on the bass, kick and riff and reach Main within five seconds |
| Bass to the front | The developer asked for the bass to carry on while the chords step out, and for funky arpeggios on it | Bass lines in new songs, breakdowns and drops that belong to the bass, and a breakdown with only the riff and the kick |
| New sky on the main page | The developer wanted to explore new songs and play favorites from one place | A button beside Songs |
| Music that plays through a rename | The developer’s playtesting on iPhone, where renaming a song made its last sound stutter | Questions in a box of Meridian’s own, because the phone’s boxes freeze the page |
| Updates that arrive whole | The developer’s iPhone paired a new page with older code after an update | A page that checks its code and refreshes itself, and an offline copy that is only kept once every file is verified |
| Timing marker | The developer wanted to see where a moved planet started | The distance from its start, and a way back |

## V4.0 · Musicianship

The developer supplied research on music theory, set the rule that theory guides and never decides, and tuned the results by ear. Claude did follow-up research, measured thousands of generated songs and wrote the code.

| Addition | Idea and direction | What Claude built |
| --- | --- | --- |
| Musicians who listen | The developer wanted the galaxies to sound like players listening to each other, and supplied research on music theory and perception | Chords that move, a riff with a shape, planned surprises and answers between parts |
| Theory as a guide | The developer asked for clashes, wrong notes and experiments, with no strict rules | A daring that each song rolls for itself, which sets how often every rule is broken |
| Pads with more to them | The developer wanted saw and other waves behind the harmony | Five pads made from saw, square and triangle waves through moving filters |
| Long notes in tune | The developer heard chords that were off more often than not, and the same few melody sounds | Pads and basses that share one chord, chords picked to suit the melody, and equal odds for twelve melody sounds |
| Drops that belong to the song | The developer heard drops land on a timed interval instead of the song's own pattern | A drop waits for the beat where the kick and the bass are due, so its build can be shorter or longer. Other changes wait for the riff to finish |
| More from the synth | The developer liked the pads and wanted other sounds made the same way | Fourteen more synths, using FM, ring modulation, tuned noise, distortion, pulse waves, pitch dives, stepped filters and moving vowels |
| Names | The developer noticed that names repeat, and asked for science, earth, sky, plants, animals, religion, twelve colors and spelled-out numbers, in up to four words | A name maker with hundreds of words that rest after they are used, thirty of them Claude’s choice, and eighty more scenes |

## V4.1 · Players who trade places

The developer listened to every change in a test version, edited songs by hand and asked for the numbers behind what they heard. Claude measured, wrote the code and compared the results with the songs the developer had saved.

| Addition | Idea and direction | What Claude built |
| --- | --- | --- |
| Jobs that move | The developer found new songs samey, and traced it to each galaxy always playing the same part | Melody, harmony, bass and drums land on any galaxy, and planets can trade places |
| Shifts | The developer wanted the melody, groove or drums to change when a song comes around again | One or two changes each time through, with every fourth as written, and drops where the harmony takes the tune |
| Sounds dealt like cards | The developer heard the acid bass four songs in a row, and bells in most | Decks that hold a sound back until the others have had a turn |
| Lower melodies | The developer kept turning down a high note that never stopped | Melodies that sit lower, with a top note that comes and goes |
| Planets that arrive on time | The developer saw planets sound away from the meridian, and asked whether they could change speed to reach it | Steering that hurries or slows a planet so it crosses the line on every note |
| Pads with a reason | The developer kept turning pads down, then saved one song where they interact | Fewer pads, and pad songs modeled on that one, where long sounds answer the melody and meet on the beat |

## Why the randomizer works this way

The developer wanted the fast planet to stay in time while playing less often. Slowing its orbit would change where the beat falls. Instead, Meridian decides whether to sound each crossing. This keeps the timing intact and lets a musician vary one part while holding the others steady.
