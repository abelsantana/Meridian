// Writes two ids based on the app files, so that every change ships whole. The code id is in the
// page and in build.js, which shows whether the two belong together. The offline id covers
// everything, and sw.js checks its new copy against it.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const PAGE = /<meta name=build content=(\w+)>/,
  CODE = /BUILD = '(\w+)'/,
  OFFLINE = /BUILD = '(\w+)'/;
const read = file => readFileSync(file, 'utf8');
const idOf = files => {
  const hash = createHash('sha256');
  for (const f of files) hash.update(readFileSync(f === './' ? 'index.html' : f));
  return hash.digest('hex').slice(0, 8);
};
export function build() {
  const files = [
      ...read('sw.js')
        .match(/FILES = \[(.*?)\]/s)[1]
        .matchAll(/'(.+?)'/g),
    ].map(m => m[1]),
    code = files.filter(f => /\.(js|css)$/.test(f) && f !== 'build.js');
  return {
    files,
    code: idOf(code),
    id: idOf(files),
    current: read('sw.js').match(OFFLINE)[1],
    page: read('index.html').match(PAGE)[1],
    script: read('build.js').match(CODE)[1],
  };
}
if (process.argv[2] === 'write') {
  const { code } = build();
  writeFileSync(
    'index.html',
    read('index.html').replace(PAGE, `<meta name=build content=${code}>`),
  );
  writeFileSync('build.js', read('build.js').replace(CODE, `BUILD = '${code}'`));
  const { id } = build();
  writeFileSync('sw.js', read('sw.js').replace(OFFLINE, `BUILD = '${id}'`));
  console.log('code', code, '· offline build', id);
}
