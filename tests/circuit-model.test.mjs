import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyCircuit,CircuitDocument,connectivity,solveCircuit,starterCircuit,validateDocument,customSketch,canPlace,endpointList} from '../dist/circuit-model.js';

test('breadboard strips, center trench, and power rails have separate connectivity',()=>{
 const d=emptyCircuit(),g=connectivity(d);
 assert(g.connected('bb1:A:4','bb1:E:4'));assert(g.connected('bb1:F:4','bb1:J:4'));
 assert(!g.connected('bb1:E:4','bb1:F:4'));assert(!g.connected('bb1:A:4','bb1:A:5'));
 assert(g.connected('bb1:P:1','bb1:P:22'));assert(!g.connected('bb1:P:1','bb1:N:1'));
});
test('manual wiring determines LED operation; opening and reversing the circuit change output',()=>{
 const d=starterCircuit();d.drivers.D13={mode:'high',value:0};const led=d.components.find(p=>p.type==='led');let result=solveCircuit(d);
 assert(result.outputs[led.id].powered);assert(Math.abs(result.outputs[led.id].current-(5-1.9)/240)<.0001);
 const cut=structuredClone(d);cut.wires.pop();assert(solveCircuit(cut).outputs[led.id].brightness<.001);
 const reverse=structuredClone(d);reverse.wires[1].to='uno:5V';reverse.drivers.D13.mode='low';assert.equal(solveCircuit(reverse).outputs[led.id].powered,false);
});
test('shorting power supplies is detected and prevents powered outputs',()=>{
 const m=new CircuitDocument();m.wire('uno:5V','uno:GND');const r=solveCircuit(m.data);assert(r.fatal);assert.match(r.diagnostics[0].message,/Conflicting outputs/);
});
test('placement rejects occupied pins and boundaries, and supports rotate/move',()=>{
 const m=new CircuitDocument();const id=m.addPart('led','bb1','B',5);
 assert.throws(()=>m.addPart('resistor','bb1','B',5),/occupies/);assert.throws(()=>m.addPart('resistor','bb1','B',21),/beyond/);
 m.movePart(id,'bb1','C',7,90);assert.equal(m.data.components[0].rotation,90);assert.equal(canPlace(m.data,m.data.components[0],id).ok,true);
});
test('button internal pairs bridge only while pressed',()=>{
 const m=new CircuitDocument();const b=m.addPart('button','bb1','E',4);assert(connectivity(m.data).connected(`${b}:1A`,`${b}:1B`));
 assert(!connectivity(m.data).connected(`${b}:1A`,`${b}:2A`));assert(connectivity(m.data,{[b]:true}).connected(`${b}:1A`,`${b}:2A`));
});
test('prototyping shield passes Arduino pins through and keeps perfboard pads isolated',()=>{
 const m=new CircuitDocument();m.addShield();const g=connectivity(m.data);assert(g.connected('shield:D13','uno:D13'));assert(!g.connected('proto:A:1','proto:A:2'));assert(!g.connected('proto:A:1','proto:B:1'));
 const id=m.addPart('led','proto','A',1);m.wire('shield:D13',`${id}:A`);m.remove('proto');assert.equal(m.data.shield,false);assert.equal(m.data.components.length,0);assert.equal(m.data.wires.length,0);
});
test('undo, redo, deletion, and JSON round trips preserve a valid editable circuit',()=>{
 const m=new CircuitDocument(starterCircuit()),old=JSON.stringify(m.data);const id=m.addPart('led','bb1','J',15);m.wire(`${id}:K`,'uno:GND');
 assert(m.undo());assert(!m.data.wires.some(w=>w.from===`${id}:K`));assert(m.redo());assert(m.data.wires.some(w=>w.from===`${id}:K`));
 m.remove(id);assert(!m.data.wires.some(w=>w.from.startsWith(id+':')));assert.equal(JSON.stringify(m.data),JSON.stringify(validateDocument(JSON.parse(JSON.stringify(m.data)))));
 assert(customSketch(m.data).includes('millis() / 500'));assert(!customSketch(m.data).includes('undefined'));
});
test('multiple breadboards have independent strips and bounded expansion',()=>{
 const m=new CircuitDocument(),second=m.addBreadboard();assert(!connectivity(m.data).connected('bb1:A:1',`${second}:A:1`));m.wire('bb1:A:1',`${second}:A:1`);assert(connectivity(m.data).connected('bb1:A:1',`${second}:A:1`));m.addBreadboard();assert.throws(()=>m.addBreadboard(),/three/);assert(endpointList(m.data).length>900);
});
