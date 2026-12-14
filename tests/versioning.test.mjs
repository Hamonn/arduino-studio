import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {applyVersion,findReferences,contentVersion,readSources,checkVersions} from '../scripts/version-assets.mjs';

const DIST=fileURLToPath(new URL('../dist/',import.meta.url));

test('applyVersion versions static and dynamic local imports, and replaces an old version',()=>{
 const js=`import {a} from './a.js';\nimport {b} from "./b.js?v=old";\nconst c=await import('./c.js');\nimport * as THREE from './assets/three.module.js';`;
 const out=applyVersion(js,'abc123','js');
 assert.ok(out.includes(`from './a.js?v=abc123'`));
 assert.ok(out.includes(`from "./b.js?v=abc123"`));
 assert.ok(out.includes(`import('./c.js?v=abc123')`));
 assert.ok(out.includes(`'./assets/three.module.js'`),'vendor assets stay unversioned');
});
test('applyVersion leaves look-alike text in template strings alone',()=>{
 const js='html=`<label for="x">from">${a}</label>`;const f=`from\').value`;';
 assert.equal(applyVersion(js,'v1','js'),js);
});
test('applyVersion versions the stylesheet and entry script in index.html only',()=>{
 const html='<link rel="icon" href="assets/favicon.svg"><link rel="stylesheet" href="styles.css"><script type="module" src="app.js?v=old"></script>';
 const out=applyVersion(html,'v2','html');
 assert.ok(out.includes('href="styles.css?v=v2"'));assert.ok(out.includes('src="app.js?v=v2"'));
 assert.ok(out.includes('href="assets/favicon.svg"'));
});
test('findReferences reports each versioned reference with its version',()=>{
 const refs=findReferences(`import {a} from './a.js?v=x1';const b=import('./b.js');`,'js');
 assert.deepEqual(refs,[{target:'a.js',version:'x1'},{target:'b.js',version:null}]);
});
test('contentVersion ignores existing version strings but changes with content',()=>{
 const base=[{name:'a.js',text:`import x from './b.js';`},{name:'b.js',text:'export default 1;'}];
 const versioned=base.map(f=>({...f,text:applyVersion(f.text,'zzz','js')}));
 assert.match(contentVersion(base),/^[0-9a-f]{10}$/);
 assert.equal(contentVersion(versioned),contentVersion(base));
 assert.notEqual(contentVersion([{...base[0]},{name:'b.js',text:'export default 2;'}]),contentVersion(base));
});
test('every module and page reference in dist carries the current content version',()=>{
 const problems=checkVersions(readSources(DIST));
 assert.deepEqual(problems,[],'run: node scripts/version-assets.mjs');
});
