import test from 'node:test';
import assert from 'node:assert/strict';
import {MAX_SKETCH_CHARS,MAX_SKETCHES,sketchKey,createSketchStore,resolveSketch,saveSketch,resetSketch,pruneSketches,lineDiff,diffSummary} from '../dist/sketch-store.js';

const NOW=1_800_000_000_000;
const GEN='void setup() {\n  pinMode(13, OUTPUT);\n}\nvoid loop() {\n  digitalWrite(13, HIGH);\n}';

test('sketch keys separate presets from custom circuits',()=>{
 assert.equal(sketchKey('preset','blink'),'preset:blink');
 assert.equal(sketchKey('custom','c1'),'custom:c1');
 assert.equal(sketchKey('custom',null),null);
});
test('createSketchStore keeps valid entries and drops malformed or oversized ones',()=>{
 const store=createSketchStore({'preset:blink':{code:'x',base:'y',updated:5},'custom:c1':{code:42},'bad key':{code:'x',base:'y'},'preset:big':{code:'a'.repeat(MAX_SKETCH_CHARS+1),base:''}});
 assert.deepEqual(Object.keys(store),['preset:blink']);
 assert.deepEqual(createSketchStore(null),{});assert.deepEqual(createSketchStore('nope'),{});
});
test('resolveSketch returns the generated code when there is no edit',()=>{
 assert.deepEqual(resolveSketch({},'preset:blink',GEN),{code:GEN,edited:false,stale:false});
});
test('saving an edit is immutable and records the generated base',()=>{
 const empty={},edited=GEN.replace('HIGH','LOW');
 const store=saveSketch(empty,'preset:blink',edited,GEN,NOW);
 assert.deepEqual(empty,{});
 assert.deepEqual(store['preset:blink'],{code:edited,base:GEN,updated:NOW});
 assert.deepEqual(resolveSketch(store,'preset:blink',GEN),{code:edited,edited:true,stale:false});
});
test('an edit becomes stale when the generated sketch changes underneath it',()=>{
 const store=saveSketch({},'preset:blink','// mine',GEN,NOW);
 assert.equal(resolveSketch(store,'preset:blink',GEN+'\n// new param').stale,true);
 assert.equal(resolveSketch(store,'preset:blink',GEN+'\n// new param').code,'// mine');
});
test('saving code identical to the generated sketch removes the edit',()=>{
 const store=saveSketch({},'preset:blink','// mine',GEN,NOW);
 assert.deepEqual(saveSketch(store,'preset:blink',GEN,GEN,NOW),{});
});
test('saving rejects oversized code and too many edited sketches',()=>{
 assert.throws(()=>saveSketch({},'preset:blink','a'.repeat(MAX_SKETCH_CHARS+1),GEN,NOW),/too long/);
 let store={};for(let i=0;i<MAX_SKETCHES;i++)store=saveSketch(store,`custom:c${i}`,'// x',GEN,NOW);
 assert.throws(()=>saveSketch(store,'custom:extra','// x',GEN,NOW),/up to/);
 assert.doesNotThrow(()=>saveSketch(store,'custom:c0','// y',GEN,NOW));
});
test('resetSketch removes only the requested edit',()=>{
 let store=saveSketch({},'preset:blink','// a',GEN,NOW);store=saveSketch(store,'preset:knob','// b',GEN,NOW);
 assert.deepEqual(Object.keys(resetSketch(store,'preset:blink')),['preset:knob']);
 assert.equal(resetSketch(store,'preset:missing'),store);
});
test('pruneSketches drops edits of deleted custom circuits but keeps presets',()=>{
 let store=saveSketch({},'preset:blink','// a',GEN,NOW);
 store=saveSketch(store,'custom:c1','// b',GEN,NOW);store=saveSketch(store,'custom:gone','// c',GEN,NOW);
 assert.deepEqual(Object.keys(pruneSketches(store,['c1'])).sort(),['custom:c1','preset:blink']);
 assert.equal(pruneSketches(store,['c1','gone']),store);
});
test('lineDiff marks added, removed and unchanged lines with line numbers',()=>{
 const diff=lineDiff('a\nb\nc','a\nB\nc\nd');
 assert.deepEqual(diff.map(d=>`${d.type}:${d.text}`),['same:a','del:b','add:B','same:c','add:d']);
 assert.deepEqual(diff[2],{type:'add',text:'B',oldNo:null,newNo:2});
 assert.deepEqual(diff[1],{type:'del',text:'b',oldNo:2,newNo:null});
 assert.deepEqual(diffSummary(diff),{added:2,removed:1});
 assert.deepEqual(diffSummary(lineDiff(GEN,GEN)),{added:0,removed:0});
});
