import test from 'node:test';
import assert from 'node:assert/strict';
import { NoteStore } from '../notestore.js';

const settle = () => new Promise(resolve => setTimeout(resolve, 5));
const notes = (...names) => new Map(names.map(name => [name, { name }]));
// Every note is 100 samples, or 400 bytes.
const make = (limit, rendered = []) =>
  new NoteStore(
    async note => {
      rendered.push(note.name);
      return { length: 100, name: note.name };
    },
    () => 100,
    limit,
  );

test('prepares the wanted notes in order and lets go of the rest', async () => {
  const rendered = [],
    store = make(4000, rendered);
  store.want(notes('a', 'b', 'c'));
  assert.equal(store.get('a'), undefined, 'played live until it is ready');
  await settle();
  assert.deepEqual(rendered, ['a', 'b', 'c']);
  store.want(notes('b', 'd'));
  await settle();
  assert.deepEqual([...store.ready.keys()], ['b', 'd']);
  assert.deepEqual(rendered, ['a', 'b', 'c', 'd'], 'a note it still has is not rendered again');
  store.want(notes());
  assert.equal(store.bytes, 0);
});
test('never holds more than its limit, and keeps the busiest notes', async () => {
  const store = make(1000);
  store.want(notes('a', 'b', 'c', 'd'));
  await settle();
  assert.deepEqual([...store.ready.keys()], ['a', 'b']);
  store.want(notes('c', 'a', 'b'));
  await settle();
  assert.deepEqual([...store.ready.keys()].sort(), ['a', 'c']);
  assert.ok(store.bytes <= 1000);
});
test('changing its mind while preparing, or failing, leaves nothing stray', async () => {
  const store = make(4000);
  store.want(notes('a', 'b'));
  store.want(notes('c'));
  await settle();
  assert.deepEqual([...store.ready.keys()], ['c']);
  const broken = new NoteStore(
    async () => {
      throw Error('no');
    },
    () => 100,
  );
  broken.want(notes('a', 'b'));
  await settle();
  assert.equal(broken.ready.size, 0);
  assert.equal(broken.busy, false);
});
