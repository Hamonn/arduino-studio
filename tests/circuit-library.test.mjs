import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyCircuit,starterCircuit} from '../dist/circuit-model.js';
import {CIRCUITS} from '../dist/simulation.js';
import {MAX_CIRCUITS,createLibrary,ensureActive,activeCircuit,addCircuit,renameCircuit,duplicateCircuit,removeCircuit,saveCircuitData,setActive,searchPresets,searchCustom,circuitStats,uniqueName,fileSlug,formatUpdated} from '../dist/circuit-library.js';

const NOW=1_800_000_000_000;

test('creates an empty library when nothing was saved',()=>{
 const lib=createLibrary(undefined,undefined,NOW);
 assert.deepEqual(lib,{activeId:null,items:[]});
});
test('migrates the legacy single custom circuit into the library',()=>{
 const legacy=starterCircuit(),lib=createLibrary(undefined,legacy,NOW);
 assert.equal(lib.items.length,1);assert.equal(lib.activeId,lib.items[0].id);
 assert.equal(lib.items[0].name,'My first circuit');assert.equal(lib.items[0].data.components.length,2);
});
test('restores a saved library, dropping invalid entries and fixing a dangling active id',()=>{
 const saved={activeId:'gone',items:[{id:'c1',name:'Lamp',created:1,updated:2,data:emptyCircuit()},{id:'c2',name:'Broken',data:{boards:'nope'}},null,{id:'c1',name:'Dup',data:emptyCircuit()}]};
 const lib=createLibrary(saved,starterCircuit(),NOW);
 assert.deepEqual(lib.items.map(i=>i.name),['Lamp']);assert.equal(lib.activeId,'c1');
});
test('addCircuit is immutable, assigns a unique name, and makes the new circuit active',()=>{
 const base=createLibrary(undefined,undefined,NOW);
 const {library:one,id:a}=addCircuit(base,{name:'Night light',data:emptyCircuit(),now:NOW});
 const {library:two,id:b}=addCircuit(one,{name:'Night light',data:emptyCircuit(),now:NOW+1});
 assert.equal(base.items.length,0);assert.equal(one.items.length,1);
 assert.notEqual(a,b);assert.equal(two.activeId,b);
 assert.deepEqual(two.items.map(i=>i.name),['Night light','Night light 2']);
});
test('addCircuit rejects invalid data and refuses to exceed the limit',()=>{
 const base=createLibrary(undefined,undefined,NOW);
 assert.throws(()=>addCircuit(base,{name:'x',data:{boards:[]},now:NOW}));
 let lib=base;for(let i=0;i<MAX_CIRCUITS;i++)lib=addCircuit(lib,{name:'c',data:emptyCircuit(),now:NOW}).library;
 assert.throws(()=>addCircuit(lib,{name:'c',data:emptyCircuit(),now:NOW}),/up to/);
});
test('renameCircuit trims, limits length, falls back to a default name, and bumps updated',()=>{
 const {library,id}=addCircuit(createLibrary(),{name:'Old',data:emptyCircuit(),now:NOW});
 const renamed=renameCircuit(library,id,'  '+'x'.repeat(80)+'  ',NOW+5);
 assert.equal(renamed.items[0].name.length,48);assert.equal(renamed.items[0].updated,NOW+5);
 assert.equal(renameCircuit(library,id,'   ',NOW).items[0].name,'Untitled circuit');
 assert.equal(library.items[0].name,'Old');
});
test('duplicateCircuit deep-copies data and places the copy right after the original',()=>{
 let {library,id}=addCircuit(createLibrary(),{name:'Blinker',data:starterCircuit(),now:NOW});
 library=addCircuit(library,{name:'Other',data:emptyCircuit(),now:NOW}).library;
 const {library:dup,id:copy}=duplicateCircuit(library,id,NOW+1);
 assert.deepEqual(dup.items.map(i=>i.name),['Blinker','Blinker copy','Other']);
 assert.equal(dup.activeId,copy);
 dup.items[1].data.components.pop();assert.equal(dup.items[0].data.components.length,2);
});
test('removeCircuit picks a neighbour as active when the active circuit is removed',()=>{
 let lib=createLibrary();const ids=[];
 for(const name of ['A','B','C']){const r=addCircuit(lib,{name,data:emptyCircuit(),now:NOW});lib=r.library;ids.push(r.id);}
 lib=setActive(lib,ids[1]);
 const after=removeCircuit(lib,ids[1]);assert.deepEqual(after.items.map(i=>i.name),['A','C']);assert.equal(after.activeId,ids[2]);
 const last=removeCircuit(removeCircuit(after,ids[0]),ids[2]);assert.deepEqual(last,{activeId:null,items:[]});
 assert.equal(removeCircuit(lib,ids[0]).activeId,ids[1]);
});
test('saveCircuitData only bumps updated when the data actually changed',()=>{
 const {library,id}=addCircuit(createLibrary(),{name:'A',data:emptyCircuit(),now:NOW});
 assert.equal(saveCircuitData(library,id,emptyCircuit(),NOW+9),library);
 const changed=saveCircuitData(library,id,starterCircuit(),NOW+9);
 assert.equal(changed.items[0].updated,NOW+9);assert.equal(changed.items[0].data.components.length,2);
});
test('ensureActive creates a blank circuit only when the library is empty',()=>{
 const filled=ensureActive(createLibrary(),NOW);assert.equal(filled.items.length,1);assert.equal(activeCircuit(filled).name,'Untitled circuit');
 assert.equal(ensureActive(filled,NOW),filled);
 assert.equal(activeCircuit(createLibrary()),null);
});
test('searchPresets matches name, description and badge case-insensitively',()=>{
 assert.equal(searchPresets(CIRCUITS,'').length,CIRCUITS.length);
 assert.deepEqual(searchPresets(CIRCUITS,'SERVO').map(c=>c.id),['servo']);
 assert.deepEqual(searchPresets(CIRCUITS,'analog input').map(c=>c.id),['knob']);
 assert.deepEqual(searchPresets(CIRCUITS,'zzz'),[]);
});
test('searchCustom filters saved circuits by name and contained part types',()=>{
 let lib=addCircuit(createLibrary(),{name:'Desk lamp',data:starterCircuit(),now:NOW}).library;
 lib=addCircuit(lib,{name:'Blank',data:emptyCircuit(),now:NOW}).library;
 assert.deepEqual(searchCustom(lib,'lamp').map(i=>i.name),['Desk lamp']);
 assert.deepEqual(searchCustom(lib,'resistor').map(i=>i.name),['Desk lamp']);
 assert.equal(searchCustom(lib,' ').length,2);
});
test('helpers: stats, unique names, file slugs and relative times',()=>{
 assert.deepEqual(circuitStats(starterCircuit()),{parts:2,wires:2});
 assert.equal(uniqueName(['A','A 2'],'A'),'A 3');assert.equal(uniqueName([],'B'),'B');
 assert.equal(fileSlug('Night Light #2!'),'night-light-2');assert.equal(fileSlug('***'),'circuit');
 assert.equal(formatUpdated(NOW-10_000,NOW),'just now');
 assert.equal(formatUpdated(NOW-5*60_000,NOW),'5 min ago');
 assert.equal(formatUpdated(NOW-3*3_600_000,NOW),'3 h ago');
 assert.match(formatUpdated(NOW-5*86_400_000,NOW),/\d{4}/);
});
