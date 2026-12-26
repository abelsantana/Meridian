// Deals out the sounds of new songs like cards, so that chance does not bring the same one back
// for several songs in a row. No DOM, audio or storage access.

// The basses, and the ones that sound electronic, which are easy to take for each other.
const basses = ['Deep bass', 'Pluck bass', 'Pulse bass', 'Acid bass', 'Wobble bass', 'Fuzz bass'],
  electronic = basses.slice(2);
// The sounds that carry melodies, grouped by what they are like to hear. Whatever is struck and
// rings is a bell here, since a song led by one sounds much like a song led by another.
export const groups = {
  bells: [
    'Glass bells',
    'FM bell',
    'Moon chime',
    'Vibraphone',
    'Handpan',
    'Meridian',
    'Marimba',
    'Kalimba',
    'Xylophone',
  ],
  pianos: ['Felt piano', 'Rhodes-style', 'Acoustic piano'],
  synths: ['Synth pluck', 'Soft lead', 'Comet pluck', 'Arcade lead'],
  air: ['Harp', 'Flute', 'Bowed strings', 'Synth brass', 'Warm organ'],
};
// Too slow to speak in a quick melody.
export const slow = ['Bowed strings', 'Synth brass', 'Warm organ'];
const times = (count, card) => Array(count).fill(card);
const cards = {
  bass: basses,
  // How many songs in twenty each group leads.
  lead: [...times(6, 'bells'), ...times(4, 'pianos'), ...times(5, 'synths'), ...times(5, 'air')],
  // The long sounds behind the harmony. The saw pad is a favorite, so it comes up twice as often.
  pad: [
    ...times(2, 'Saw pad'),
    'Warm organ',
    'Flute',
    'Bowed strings',
    'Dusk pad',
    'Square pad',
    'Triangle pad',
    'Sweep pad',
    'Choir pad',
    'Solar wind',
    'Android choir',
    'Star static',
    'Pulsar',
  ],
  ...groups,
};
// Whether a card can follow the ones before it, latest last.
const follows = {
  bass: (card, past) =>
    card !== past.at(-1) &&
    !(electronic.includes(card) && past.slice(-2).filter(c => electronic.includes(c)).length > 1),
  lead: (card, past) => card !== 'bells' || past.at(-1) !== 'bells',
};
const differs = (card, past) => card !== past.at(-1);
// Shuffles tried before an order that breaks a rule is good enough.
const TRIES = 400;

export class Decks {
  // `kept` is what `toJSON` gave, from an earlier visit. Anything odd in it is left out.
  constructor(kept) {
    const read = (list, name) =>
      Array.isArray(list) ? list.filter(card => cards[name].includes(card)).slice(0, 40) : [];
    this.left = {};
    this.past = {};
    for (const name of Object.keys(cards)) {
      this.left[name] = read(kept?.left?.[name], name);
      this.past[name] = read(kept?.past?.[name], name).slice(-2);
    }
  }
  toJSON() {
    return { left: this.left, past: this.past };
  }
  // The next card that suits the song. One that does not waits for a later song.
  draw(name, { some }, suits = () => true) {
    const past = this.past[name],
      fine = follows[name] ?? differs,
      find = () => {
        const at = this.left[name].findIndex(card => suits(card) && fine(card, past));
        return at < 0 ? this.left[name].findIndex(suits) : at;
      };
    if (find() < 0) this.shuffle(name, some);
    const [card] = this.left[name].splice(Math.max(0, find()), 1);
    this.past[name] = [...past, card].slice(-2);
    return card;
  }
  // Puts back every card that has been dealt, in an order that keeps to the rules.
  shuffle(name, some) {
    const waiting = this.left[name],
      dealt = cards[name].filter(card => !waiting.includes(card)),
      fine = follows[name] ?? differs;
    let order;
    for (let tries = 0; tries < TRIES; tries++) {
      order = some(dealt, dealt.length);
      const all = [...this.past[name], ...order],
        from = this.past[name].length;
      if (order.every((card, i) => fine(card, all.slice(0, from + i)))) break;
    }
    this.left[name] = [...waiting, ...order];
  }
}
