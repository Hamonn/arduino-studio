import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyCircuit,starterCircuit,CircuitDocument,endpointList} from '../dist/circuit-model.js';
import {previewModel,previewSVG,describeCircuit} from '../dist/circuit-preview.js';

const inside=([x,z],[minX,minZ,w,h])=>x>=minX&&x<=minX+w&&z>=minZ&&z<=minZ+h;

test('preview model of an empty circuit shows the Uno and the main breadboard only',()=>{
 const m=previewModel(emptyCircuit());
 assert.equal(m.boards.length,1);assert.equal(m.boards[0].id,'bb1');
 assert.ok(m.uno.w>0&&m.uno.h>0);assert.equal(m.shield,false);
 assert.deepEqual(m.parts,[]);assert.deepEqual(m.wires,[]);
});
test('preview model places every part and wire inside the view box',()=>{
 const doc=starterCircuit(),m=previewModel(doc);
 assert.equal(m.parts.length,2);assert.equal(m.wires.length,2);
 for(const w of m.wires){assert.ok(inside(w.from,m.viewBox));assert.ok(inside(w.to,m.viewBox));}
 for(const p of m.parts)for(const pt of p.points)assert.ok(inside(pt,m.viewBox));
 assert.equal(m.wires[0].color,doc.wires[0].color);
});
test('preview wire endpoints match the endpoint geometry used by the 3D builder',()=>{
 const doc=starterCircuit(),byId=new Map(endpointList(doc).map(e=>[e.id,e.position]));
 const m=previewModel(doc),w=doc.wires[0],pos=byId.get(w.from);
 assert.deepEqual(m.wires[0].from,[pos[0],pos[2]]);
});
test('preview model includes extra breadboards and the proto shield',()=>{
 const d=new CircuitDocument(emptyCircuit());d.transact(x=>{x.boards.push({id:'bb2',type:'breadboard',x:42,z:56});x.shield=true;});
 const m=previewModel(d.data);
 assert.deepEqual(m.boards.map(b=>b.id),['bb1','bb2','proto']);assert.equal(m.shield,true);
});
test('previewSVG renders one line per wire and one shape per part, with an escaped title',()=>{
 const svg=previewSVG(starterCircuit(),{title:'<Lamp & "co">'});
 assert.match(svg,/^<svg [^>]*viewBox="[-\d. ]+"/);
 assert.equal((svg.match(/class="pv-wire"/g)||[]).length,2);
 assert.equal((svg.match(/class="pv-part /g)||[]).length,2);
 assert.ok(svg.includes('&lt;Lamp &amp; &quot;co&quot;&gt;'));assert.ok(!svg.includes('<Lamp'));
});
test('describeCircuit lists parts with placement and properties, and wires by readable terminal names',()=>{
 const doc=starterCircuit(),info=describeCircuit(doc);
 const resistor=info.parts.find(p=>p.type==='resistor');
 assert.equal(resistor.name,'Resistor');assert.equal(resistor.place,'BB1 C5');assert.ok(resistor.details.includes('220 Ω'));
 assert.equal(info.wires.length,2);
 assert.equal(info.wires[0].from,'D13');assert.match(info.wires[0].to,/Resistor/);
 assert.ok(info.drivers.some(d=>d.startsWith('D13')));
});
test('describeCircuit tolerates a wire whose terminal no longer exists',()=>{
 const doc=starterCircuit();doc.wires.push({id:'wire99',from:'uno:D2',to:'ghost:1',color:'#3d596b'});
 assert.equal(describeCircuit(doc).wires.at(-1).to,'ghost:1');
 assert.equal(previewModel(doc).wires.length,2);
});
