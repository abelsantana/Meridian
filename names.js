// Names for new songs, of two to four words. Several shapes and many hundreds of words, so that a
// name is a small surprise. No DOM or storage access.
const split = text => text.trim().split(/\s*,\s*/);

// ---- Words --------------------------------------------------------------------
const colors = split(`Red, Orange, Yellow, Green, Blue, Indigo, Violet, Pink, White, Black, Silver,
  Gold`);
const numbers =
  split(`Two, Three, Four, Five, Six, Seven, Eight, Nine, Ten, Eleven, Twelve, Thirteen,
  Seventeen, Twenty-One, Thirty, Forty, Fifty, Ninety-Nine, One Hundred, One Thousand, One Million`);
// Words that would make a quick song sound sleepy.
const gentle = split(`Low, Soft, Slow, Still, Quiet, Silent, Drowsy, Hushed, Gentle, Sleepy, Tender,
  Weightless, Patient, Lullaby`);
const moods = [
  ...gentle.slice(0, -1),
  ...split(`Pale, Cold, Deep, Hollow, Hidden, Secret, Wild, Wandering, Restless, Distant, Lost,
    Borrowed, Broken, Burning, Frozen, Falling, Floating, Spinning, Bright, Dusty, Salty, Smoky,
    Sunlit, Moonlit, Lucky, Curious, Crooked, Tiny, Giant, Endless, Sudden, Upside-Down, Left-Handed,
    Barefoot, Unwritten, Invisible, Loud, Sweet, Strange, Brave, Ancient, Future, Electric, Magnetic`),
];
// Science and earth words that describe something.
const sciences =
  split(`Quantum, Atomic, Kinetic, Thermal, Molten, Tectonic, Volcanic, Glacial, Tidal,
  Lunar, Solar, Stellar, Cosmic, Galactic, Orbital, Polar, Equatorial, Tropical, Alpine, Arctic,
  Coastal, Fossil, Mineral, Crystal, Granite, Basalt, Obsidian, Quartz, Amber, Copper, Cobalt, Iron,
  Marble, Opal, Jade, Radiant, Harmonic, Elastic, Parallel, Infrared, Ultraviolet, Celestial,
  Interstellar, Jurassic, Botanical, Nocturnal, Migrating, Blooming`);

// Things that can be counted, by subject.
const sky =
  split(`Moon, Star, Comet, Planet, Meteor, Nebula, Galaxy, Quasar, Pulsar, Supernova, Eclipse,
  Asteroid, Constellation, Satellite, Aurora, Orbit, Equinox, Solstice, Black Hole, Red Dwarf,
  Telescope`);
const earth =
  split(`Canyon, Geyser, Glacier, Volcano, Fossil, Crystal, Geode, Cavern, Fault Line, Boulder,
  Diamond, Sapphire, Emerald, Garnet, Sandstone, Stalactite, Crater, Lava Flow, Landslide, Earthquake`);
const lands =
  split(`Island, Delta, Archipelago, Fjord, Peninsula, Lagoon, Desert, Oasis, Tundra, Savanna,
  Plateau, Valley, Mountain, River, Harbor, Meridian, Equator, Horizon, Atoll, Monsoon, Tide, Waterfall,
  Prairie, Reef`);
const physics =
  split(`Photon, Electron, Neutrino, Quark, Atom, Magnet, Pendulum, Prism, Wavelength, Particle,
  Spectrum, Paradox, Vector, Frequency, Molecule, Isotope, Catalyst, Theorem, Lightning Bolt, Circuit`);
const flora =
  split(`Orchid, Fern, Willow, Cactus, Lotus, Magnolia, Juniper, Sequoia, Clover, Marigold,
  Jasmine, Lily, Dandelion, Mushroom, Thistle, Poppy, Baobab, Cypress, Hibiscus, Sunflower, Bamboo,
  Acorn, Wildflower, Mangrove`);
const fauna =
  split(`Fox, Heron, Whale, Octopus, Owl, Moth, Firefly, Jellyfish, Panther, Raven, Tortoise,
  Sparrow, Coyote, Tiger, Otter, Hummingbird, Dragonfly, Elephant, Manta Ray, Falcon, Lynx, Wolf, Crane,
  Beetle, Seahorse, Flamingo, Gecko, Butterfly`);
// Sacred words from many traditions.
const sacred =
  split(`Temple, Cathedral, Pilgrim, Psalm, Hymn, Prayer, Halo, Shrine, Monastery, Pagoda,
  Minaret, Mandala, Sutra, Mantra, Angel, Candle, Blessing, Miracle, Oracle, Prophet, Chapel, Sanctuary,
  Altar, Relic, Garden, Bell`);
const things =
  split(`Lantern, Signal, Mirage, Staircase, Elevator, Mirror, Compass, Atlas, Rocket, Motel, Diner,
  Arcade, Carousel, Parade, Museum, Library, Station, Highway, Submarine, Sailboat, Lighthouse, Robot,
  Ghost, Astronaut, Sailor, Magician, Clock, Umbrella, Postcard, Kite, Feather, Echo, Shadow, Daydream`);
// Dealer's choice: thirty words that belong to none of the subjects above.
const dealers =
  split(`Accordion, Typewriter, Trampoline, Marionette, Jukebox, Pinwheel, Zeppelin, Kaleidoscope,
  Trombone, Blueprint, Riddle, Chandelier, Hammock, Teapot, Skateboard, Matchbox, Locket, Harmonica,
  Thimble, Suitcase, Crossword, Tambourine, Boomerang, Tuxedo, Waffle, Heist, Alibi, Encore,
  Somersault, Whirligig`);
const subjects = [sky, earth, lands, physics, flora, fauna, sacred, things, dealers];

// Things that can't be counted.
const forces =
  split(`Gravity, Starlight, Thunder, Dust, Rain, Snow, Fog, Magma, Moonlight, Pollen, Honey, Salt,
  Static, Entropy, Momentum, Inertia, Dark Matter, Antimatter, Stardust, Moss, Driftwood, Incense, Grace,
  Silence, Ember, Haze, Glow, Dawn, Drift, Sea, Lake`);
const above = split(`Mercury, Venus, Mars, Jupiter, Saturn, Neptune, Pluto, Europa, Titan, Orion,
  Andromeda, Polaris, Sirius, Vega, Cassiopeia, the Moon, the Sun, the Equator, the Andes, the Sahara,
  Patagonia, Iceland, the Pacific, Kilimanjaro, the Himalayas, Antarctica, Madagascar`);
const beside = split('Over, Under, Beyond, Near, Before');
const forms = split(`Waltz, Lullaby, Anthem, Postcard, Map, Song, Toast, Ticket, Serenade, Telegram,
  Hymn, Field Guide`);
const places =
  split(`Diner, Motel, Rooftop, Parade, Picnic, Bus Stop, Arcade, Laundromat, Bakery, Tea,
  Breakfast, Rush Hour, Beach, Car Wash, Karaoke, Observatory`);
const where =
  split(`on Mars, on the Moon, on Saturn, at Midnight, at Noon, in Orbit, Underwater, After Dark,
  at Sunrise, in Slow Motion, on Venus, Next Door, at Low Tide, in Zero Gravity`);
const almost = split('Almost, Nearly, After, Until, Beyond, Halfway to, Not Quite'),
  times =
    split(`Midnight, Morning, Tuesday, Summer, Winter, Tomorrow, Thunder, Saturn, Neptune, Moonrise,
  October, Jupiter, Solstice, Pangaea, Absolute Zero`);

const irregular = {
    Wolf: 'Wolves',
    Fox: 'Foxes',
    Lynx: 'Lynxes',
    Octopus: 'Octopuses',
    Volcano: 'Volcanoes',
    Spectrum: 'Spectra',
  },
  unchanging = split('Jellyfish, Bamboo, Sandstone');
export const plural = word =>
  irregular[word] ??
  (unchanging.includes(word)
    ? word
    : /(s|x|ch|sh)$/.test(word)
      ? word + 'es'
      : /[^aeiou]y$/.test(word)
        ? word.slice(0, -1) + 'ies'
        : word + 's');

// Chance can pair almost anything, but it doesn't put colors on people.
const people = split('Pilgrim, Angel, Oracle, Prophet, Astronaut, Sailor, Magician');
const has = (words, list) =>
  list.some(word => words.includes(word) || words.includes(plural(word)));
export const jars = name => {
  const words = name.split(' ');
  return (has(words, people) && has(words, colors)) || name.includes('Black Panther');
};

// ---- Shapes ---------------------------------------------------------------------
// Each part of a name is a list to pick from, a list of lists, or a word that is always there.
// `many` makes what is picked plural.
const many = lists => ({ many: lists }),
  describing = [moods, sciences];
const shapes = [
  // [How often, ...parts]
  [5, describing, subjects],
  [3, colors, subjects],
  [2, [...describing, colors], forces],
  [4, numbers, many(subjects)],
  [4, numbers, colors, many(subjects)],
  [3, numbers, describing, many(subjects)],
  [3, describing, colors, subjects],
  [2, moods, sciences, subjects],
  [2, numbers, moods, colors, many(subjects)],
  [3, numbers, many(subjects), beside, above],
  [2, subjects, beside, above],
  [2, [sacred, lands, earth, things], 'of', many([sky, earth, flora, fauna, physics])],
  [2, [sacred, lands, sky], 'of the', [flora, fauna, sky]],
  [2, forms, 'for', many([sky, fauna, flora, physics])],
  [1, forms, 'for', describing, many([sky, fauna, physics])],
  [1, places, where],
  [1, almost, times],
].flatMap(([times, ...parts]) => Array(times).fill(parts));

const MOST_WORDS = 4;
// The longest name that fits beside the arrows on a small phone.
const LONGEST = 26;
// Words that carry a name, in the singular, near enough.
const keyWords = name =>
  name
    .split(' ')
    .filter(word => word.length > 3)
    .map(word => word.replace(/(ies|y|es|s)$/, ''));

// How many names it takes before a word can come back. Colors and numbers are few, so they only
// rest for a handful.
const RESTS = 40,
  RESTS_SHORT = 4;
const few = new Set([...colors, ...numbers].flatMap(keyWords));
export class Namer {
  recent = [];
  given = new Set();
  // `taken` are names already in use. `quick` leaves out the sleepy words.
  name({ pick }, { taken = [], quick = false } = {}) {
    const lately = this.recent.flatMap(keyWords),
      justNow = this.recent.slice(-RESTS_SHORT).flatMap(keyWords),
      resting = new Set([...lately.filter(word => !few.has(word)), ...justNow]),
      choose = part => {
        if (typeof part === 'string') return part;
        if (part.many) return plural(choose(part.many));
        return choose(pick(part));
      };
    let name;
    // If nothing is free after this many, a repeat is better than no name.
    for (let tries = 0; tries < 200; tries++) {
      name = pick(shapes).map(choose).join(' ');
      const words = name.split(' '),
        keys = keyWords(name);
      if (words.length > MOST_WORDS || name.length > LONGEST || jars(name)) continue;
      if (new Set(keys).size < keys.length || taken.includes(name) || this.given.has(name))
        continue;
      if (quick && words.some(word => gentle.includes(word))) continue;
      if (!keys.some(word => resting.has(word))) break;
    }
    this.given.add(name);
    this.recent = [...this.recent, name].slice(-RESTS);
    return name;
  }
}
