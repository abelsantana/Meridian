// What Meridian remembers on this device. Browsers may refuse, so neither call ever throws.
export const KEYS = {
  working: 'meridian.v3.working',
  main: 'meridian.v3.builtin',
  route: 'meridian.v3.route',
  names: 'meridian.v3.names',
  decks: 'meridian.v3.decks',
  found: 'meridian.v3.found',
  sky: 'meridian.v3.sky',
  saver: 'meridian.v3.saver',
};
export const memory = {
  get(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  // Returns whether the value was kept.
  set(key, value) {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  },
};
