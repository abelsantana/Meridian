// The menus for arpeggios and octave patterns. Harmonies uses them for a galaxy, and Celestials
// for one planet, which can also follow its galaxy.
import { INSTRUMENT_ARP, arps, octaves } from '../movement.js';

const FOLLOW = '';
// Off first, then the choice that needs no thought.
const arpOrder = ['0', INSTRUMENT_ARP, ...Object.keys(arps).slice(1, -1)],
  // Random stands apart from the patterns that repeat.
  octaveOrder = octaves
    .map((pattern, i) => i)
    .sort((a, b) => (octaves[a][1] ? 0 : 1) - (octaves[b][1] ? 0 : 1));
function fillMenu(menu, list, order, follows) {
  const options = order.map(i => new Option(list[i][0], i));
  menu.replaceChildren(...(follows ? [new Option('Same as galaxy', FOLLOW)] : []), ...options);
}
// `follows` is for a planet, whose menu can also follow its galaxy.
export const fillArps = (menu, follows) => fillMenu(menu, arps, arpOrder, follows);
export const fillOctaves = (menu, follows) => fillMenu(menu, octaves, octaveOrder, follows);
export function fillMoves(menu) {
  menu.replaceChildren(new Option('Each crossing', 'crossing'), new Option('Each note', 'note'));
}
// What a menu's value means for a planet: null follows the galaxy.
export const ownChoice = value => (value === FOLLOW ? null : value);
