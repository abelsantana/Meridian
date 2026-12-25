// Ready-made notes for busy arrangements. A piano note takes eight oscillators, so hundreds
// at once can be more than a phone can make in time. Here each one is rendered once and then
// replayed, with the same samples it would have had. Light arrangements never use this.
const BYTES = 4;
// A long note takes about 0.8 MB, so this holds around 75 of them.
export const LIMIT = 64 * 2 ** 20;

export class NoteStore {
  // `render(note)` promises an AudioBuffer, and `size(note)` says how many samples it needs.
  constructor(render, size, limit = LIMIT) {
    Object.assign(this, { render, size, limit, ready: new Map(), wanted: new Map(), busy: false });
  }
  get bytes() {
    let sum = 0;
    for (const buffer of this.ready.values()) sum += buffer.length * BYTES;
    return sum;
  }
  get(key) {
    return this.ready.get(key);
  }
  // Takes the notes an arrangement can play, busiest first, as a map from key to note. Lets go
  // of all others. Notes that are still being prepared, or do not fit, are simply played live.
  want(notes) {
    this.wanted = notes;
    let room = this.limit;
    const kept = new Set();
    for (const [key, note] of notes) if ((room -= this.size(note) * BYTES) >= 0) kept.add(key);
    for (const key of this.ready.keys()) if (!kept.has(key)) this.ready.delete(key);
    if (!this.busy) this.fill();
  }
  next() {
    let room = this.limit;
    for (const [key, note] of this.wanted) {
      room -= this.size(note) * BYTES;
      if (room < 0) return null;
      if (!this.ready.has(key)) return [key, note];
    }
    return null;
  }
  // One at a time, so that preparing notes never competes with playing them.
  async fill() {
    this.busy = true;
    for (let next; (next = this.next());) {
      const [key, note] = next;
      try {
        const buffer = await this.render(note);
        if (this.wanted.has(key)) this.ready.set(key, buffer);
      } catch {
        // This device cannot render it. Leave the arrangement to be played live.
        this.wanted = new Map();
      }
    }
    this.busy = false;
  }
}
