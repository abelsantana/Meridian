// Writes a build id based on the app files into sw.js, so every change ships a new offline copy.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
export function build() {
  const sw = readFileSync('sw.js', 'utf8'),
    files = [...sw.match(/FILES = \[(.*?)\]/s)[1].matchAll(/'(.+?)'/g)].map(m => m[1]);
  const hash = createHash('sha256');
  for (const f of files) hash.update(readFileSync(f === './' ? 'index.html' : f));
  return {
    sw,
    files,
    id: hash.digest('hex').slice(0, 8),
    current: sw.match(/CACHE = 'meridian-[\d.]+-(\w+)'/)[1],
  };
}
if (process.argv[2] === 'write') {
  const { sw, id, current } = build();
  writeFileSync('sw.js', sw.replace(current, id));
  console.log('offline build', id);
}
