export function seeded(seed = 1) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
export function toTracks(song) {
  return song.parts.map((part, i) => {
    const tr = { ...part, i };
    tr.ps = part.notes.map((n, j) => ({ ...n, tr, j }));
    return tr;
  });
}
export class Store {
  constructor(data = {}) {
    this.data = data;
  }
  getItem(k) {
    return this.data[k] ?? null;
  }
  setItem(k, v) {
    if (this.full) throw Object.assign(Error('full'), { name: 'QuotaExceededError' });
    this.data[k] = String(v);
  }
}
