// What Meridian remembers on this device. Browsers may refuse, so neither call ever throws.
export const KEYS = {
  working: 'meridian.test.working',
  main: 'meridian.test.builtin',
  route: 'meridian.test.route',
  names: 'meridian.test.names',
  decks: 'meridian.test.decks',
  found: 'meridian.test.found',
  sky: 'meridian.test.sky',
  saver: 'meridian.test.saver',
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
