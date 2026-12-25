import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, posix } from 'node:path';
import { gzipSync } from 'node:zlib';
import { build } from '../tools/stamp.mjs';

const read = file => readFileSync(file, 'utf8');
const { files, id, current, code: codeId, page, script } = build();
const code = files.map(f => (f === './' ? 'index.html' : f)).filter(f => !f.endsWith('.png'));
const scripts = code.filter(f => f.endsWith('.js'));
const imports = file =>
  [...read(file).matchAll(/(?:from|import) '(\..+?)'/g)].map(m => posix.join(dirname(file), m[1]));

test('the offline copy is complete and its build id is current', () => {
  assert.equal(current, id, 'run `npm run stamp`');
  assert.deepEqual([page, script], [codeId, codeId], 'the page and its code belong together');
  const links = [...read('index.html').matchAll(/(?:src|href)=([\w./]+\.\w+)/g)].map(m => m[1]);
  for (const file of [...links, ...scripts.flatMap(imports)]) assert.ok(files.includes(file), file);
  const modules = ['.', 'ui'].flatMap(dir => readdirSync(dir).map(f => posix.join(dir, f)));
  const present = modules.filter(f => f.endsWith('.js') && f !== 'sw.js');
  for (const file of present) assert.ok(files.includes(file), file + ' is not in the offline copy');
});
test('no runtime dependencies or outside requests', () => {
  assert.equal(JSON.parse(read('package.json')).dependencies, undefined);
  for (const file of [...code, 'sw.js'])
    assert.doesNotMatch(read(file).replaceAll('http://www.w3.org', ''), /https?:\/\//, file);
});
test('nothing freezes the page while music plays', () => {
  for (const file of scripts) assert.doesNotMatch(read(file), /\b(prompt|confirm|alert)\(/, file);
});
test('every module is fetched at once', () => {
  const page = read('index.html');
  for (const file of scripts)
    assert.ok(
      file === 'app.js' || page.includes('<link rel=modulepreload href=' + file + '>'),
      file,
    );
});
test('modules never import in a circle', () => {
  const visit = (file, path) => {
    assert.ok(!path.includes(file), [...path, file].join(' → '));
    for (const next of imports(file)) visit(next, [...path, file]);
  };
  visit('app.js', []);
});
// The size is reported rather than capped, so that nobody saves bytes by squeezing the code.
test('report the size of the app', t => {
  const sizes = [...code, 'sw.js'].map(file => {
    const bytes = readFileSync(file);
    return [bytes.length, gzipSync(bytes, { level: 9 }).length];
  });
  const sum = i => sizes.reduce((n, size) => n + size[i], 0);
  t.diagnostic(sum(0) + ' bytes of code, ' + sum(1) + ' compressed');
});
