export function seeded(seed = 1) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
export function toTracks(song) {
  return song.parts.map((part, i) => {
    const track = { ...part, index: i };
    track.planets = part.notes.map((n, j) => ({ ...n, track, index: j }));
    return track;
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
