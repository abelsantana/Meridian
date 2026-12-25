// The six built-in songs, in the order the arrows move through them. The order keeps neighbors
// far apart in tempo, scale, density and sound. A galaxy lists only what differs from a new one.
// Each note: pitch, sound, orbit in beats, beats until it first plays, chance and volume.
export const presets = [
  {
    title: 'Pale Glow',
    root: 7,
    scale: 'Major pentatonic',
    bpm: 104,
    galaxies: [
      {
        level: 0.36,
        notes: [
          [71, 'Meridian', 3, 1.5, 65],
          [76, 'Handpan', 3, 1, 75],
          [74, 'Handpan', 6, 3, 80],
          [64, 'Handpan', 8, 5, 85],
          [59, 'Handpan', 8, 4, 90],
          [59, 'Meridian', 12, 3, 100],
        ],
      },
      {
        level: 0.72,
        notes: [
          [55, 'Warm organ', 4, 0],
          [55, 'Warm organ', 6, 3],
          [62, 'Warm organ', 8, 3],
          [55, 'Warm organ', 8, 4],
          [50, 'Deep bass', 16, 10],
          [43, 'Deep bass', 16, 12],
        ],
      },
      {
        level: 0.95,
        notes: [
          [62, 'Shaker', 1, 0.75, 55],
          [49, 'Kick', 4, 0],
          [58, 'Clap', 4, 1, 90],
          [53, 'Hi-hat', 8, 7, 60],
          [47, 'Low tom', 8, 2, 50],
          [42, 'Ride', 8, 3.5, 30],
        ],
      },
    ],
  },
  {
    title: 'Blue Sea',
    root: 5,
    scale: 'Minor pentatonic',
    bpm: 84,
    galaxies: [
      {
        num: 2,
        level: 0.12,
        notes: [
          [68, 'Marimba', 4, 3.5, 35, 0.5],
          [72, 'Kalimba', 4, 3, 45],
          [75, 'Kalimba', 4, 0, 50],
          [56, 'Marimba', 7, 4.5, 60, 0.76],
          [63, 'Kalimba', 12, 4.5, 70],
          [56, 'Marimba', 16, 2, 90, 0.61],
        ],
      },
      {
        num: 2,
        octave: 'Up and back',
        level: 0.6,
        notes: [
          [53, 'Flute', 6, 4],
          [53, 'Meridian', 6, 0],
          [56, 'Meridian', 8, 6],
          [60, 'Flute', 12, 4],
          [41, 'Deep bass', 12, 9],
          [41, 'Deep bass', 24, 16],
        ],
      },
      {
        level: 0.86,
        notes: [
          [62, 'Hi-hat', 1, 0.25, 13, 0.66],
          [49, 'Kick', 2, 0],
          [58, 'Snare', 4, 1],
          [53, 'Rim click', 8, 5.5, 35],
          [47, 'Woodblock', 8, 0.5, 50],
          [42, 'Ride', 8, 7.5, 30, 0.23],
        ],
      },
    ],
  },
  {
    title: 'Soft Rain',
    root: 1,
    scale: 'Minor pentatonic',
    bpm: 62,
    galaxies: [
      {
        mute: true,
        level: 0.51,
        notes: [
          [71, 'Acoustic piano', 3, 0],
          [68, 'Rhodes-style', 4, 2],
          [64, 'Rhodes-style', 6, 3.5],
          [56, 'Acoustic piano', 6, 5],
          [56, 'Rhodes-style', 12, 7],
          [52, 'Acoustic piano', 12, 1.5],
        ],
      },
      {
        arp: '3',
        octave: 'Random',
        level: 0.6,
        notes: [
          [52, 'Bowed strings', 4, 0],
          [56, 'Meridian', 6, 4],
          [56, 'Meridian', 8, 0],
          [52, 'Meridian', 12, 8],
          [37, 'Pluck bass', 16, 15],
          [37, 'Pluck bass', 16, 0],
        ],
      },
      {
        level: 0.54,
        notes: [
          [62, 'Shaker', 1, 0.25, 40],
          [49, 'Kick', 2, 0],
          [58, 'Clap', 4, 3],
          [53, 'Hi-hat', 4, 3.5, 70],
          [47, 'Kick', 8, 4.5, 50],
          [42, 'Low tom', 8, 7.5, 30],
        ],
      },
    ],
  },
  {
    title: 'Still Sea',
    root: 6,
    scale: 'Natural minor',
    bpm: 88,
    galaxies: [
      {
        octave: 'Wave',
        level: 0.39,
        notes: [
          [78, 'Handpan', 4, 2.5],
          [73, 'Meridian', 4, 0],
          [68, 'Meridian', 5, 2],
          [64, 'Meridian', 8, 6],
          [59, 'Meridian', 10, 1.5],
          [54, 'Meridian', 12, 7.5],
        ],
      },
      {
        level: 0.6,
        notes: [
          [62, 'Hi-hat', 4, 1],
          [66, 'Kick', 6, 1],
          [62, 'Snare', 8, 3],
          [62, 'Woodblock', 12, 0],
          [47, 'Shaker', 16, 4],
          [47, 'Low tom', 24, 4],
        ],
      },
      {
        level: 0.54,
        notes: [
          [62, 'Shaker', 1, 0.25, 40],
          [49, 'Kick', 2, 0],
          [58, 'Clap', 4, 1],
          [53, 'Hi-hat', 8, 7.5, 70],
          [47, 'Low tom', 8, 0.5, 50],
          [42, 'Low tom', 16, 11.5, 30],
        ],
      },
    ],
  },
  {
    title: 'Slow Bloom',
    root: 2,
    scale: 'Major',
    bpm: 78,
    galaxies: [
      {
        arp: '3',
        octave: 'Climb',
        level: 0.26,
        notes: [
          [78, 'Marimba', 3, 1.5, 35],
          [76, 'Vibraphone', 4, 3, 45],
          [69, 'Meridian', 5, 0, 50],
          [66, 'Marimba', 6, 4.5, 60],
          [62, 'Vibraphone', 8, 2, 70],
          [50, 'Meridian', 12, 0, 90],
        ],
      },
      {
        level: 0.78,
        notes: [
          [62, 'Flute', 6, 3],
          [57, 'Warm organ', 8, 2],
          [50, 'Warm organ', 12, 4],
          [45, 'Flute', 16, 6],
          [50, 'Deep bass', 4, 2],
          [38, 'Deep bass', 8, 4],
        ],
      },
      {
        num: 2,
        level: 0.87,
        notes: [
          [62, 'Hi-hat', 1, 0.5],
          [54, 'Kick', 2, 0],
          [58, 'Snare', 4, 1],
          [51, 'Snare', 4, 3],
          [49, 'Low tom', 8, 2.5],
          [43, 'Low tom', 8, 3.5],
        ],
      },
    ],
  },
  {
    title: 'Cold Moon',
    root: 8,
    scale: 'Dorian',
    bpm: 68,
    galaxies: [
      {
        octave: 'Wave',
        level: 0.36,
        notes: [
          [80, 'Vibraphone', 2, 0],
          [78, 'Vibraphone', 3, 1.5],
          [75, 'Vibraphone', 6, 0.5],
          [68, 'Xylophone', 6, 4.5],
          [66, 'Xylophone', 8, 1],
          [61, 'Xylophone', 12, 6.5],
        ],
      },
      {
        octave: 'Up and back',
        level: 0.72,
        notes: [
          [56, 'Warm organ', 4, 1, 83],
          [49, 'Warm organ', 8, 7, 76],
          [47, 'Meridian', 8, 6, 75],
          [46, 'Warm organ', 16, 5, 80],
          [44, 'Pulse bass', 16, 14, 95],
          [37, 'Pulse bass', 16, 8],
        ],
      },
      {
        level: 0.95,
        notes: [
          [68, 'Shaker', 1, 0.25, 55],
          [63, 'Kick', 2, 0],
          [58, 'Snare', 4, 3, 90],
          [54, 'Hi-hat', 4, 3, 70],
          [49, 'Low tom', 8, 2, 50],
          [44, 'Ride', 16, 13.5, 30, 0.3],
        ],
      },
    ],
  },
];
