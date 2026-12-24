import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {build} from '../tools/stamp.mjs';
const read=f=>readFileSync(f,'utf8');
test('the offline copy is complete and its build id is current',()=>{
 const {files,id,current}=build();assert.equal(current,id,'run `npm run stamp`');
 for(const f of files)assert.ok(f==='./'||existsSync(f),f);
 for(const f of ['app.js','art.js','audio.js','songs.js','core.js','sky.js','words.js'])for(const [,dep] of read(f).matchAll(/from '\.\/(.+?)'/g))assert.ok(files.includes(dep),dep);
 for(const [,ref] of read('index.html').matchAll(/(?:src|href)=([\w./]+\.\w+)/g))assert.ok(files.includes(ref),ref)
});
test('no runtime dependencies or outside requests',()=>{
 const pkg=JSON.parse(read('package.json'));assert.equal(pkg.dependencies,undefined);
 for(const f of ['index.html','app.js','art.js','audio.js','songs.js','core.js','sky.js','words.js','sw.js'])assert.doesNotMatch(read(f).replaceAll('http://www.w3.org',''),/https?:\/\//)
});
test('code stays small',t=>{
 const files=['index.html','app.js','art.js','audio.js','songs.js','core.js','sky.js','words.js','sw.js','manifest.webmanifest'];let raw=0,small=0;
 for(const f of files){const b=readFileSync(f);raw+=b.length;small+=gzipSync(b,{level:9}).length}
 t.diagnostic(raw+' bytes raw, '+small+' bytes compressed');assert.ok(small<64000)
});
