import test from 'node:test';
import assert from 'node:assert/strict';
import {CIRCUITS,normalizeValues,CircuitSimulation,sketchFor} from '../dist/simulation.js';

test('blink respects on and off boundaries and live parameter changes',()=>{
 const values=normalizeValues('blink',{on:100,off:100});const sim=new CircuitSimulation('blink',values);
 assert.equal(sim.step(99).output.pin,1);assert.equal(sim.step(1).output.pin,0);assert.equal(sim.step(100).output.pin,1);
 values.on=50;values.off=100;sim.reset();assert.equal(sim.step(50).output.pin,0);
});
test('button toggle changes once per press and resets cleanly',()=>{
 const sim=new CircuitSimulation('button',normalizeValues('button',{mode:'toggle'}));
 assert.equal(sim.step(16,{pressed:true}).output.pin,1);assert.equal(sim.step(16,{pressed:true}).output.pin,1);
 sim.step(16,{pressed:false});assert.equal(sim.step(16,{pressed:true}).output.pin,0);
 sim.reset();assert.equal(sim.step(16,{pressed:false}).output.pin,0);
});
test('analog endpoints map to Arduino ADC and PWM endpoints',()=>{
 const v=normalizeValues('knob',{value:0}),sim=new CircuitSimulation('knob',v);
 assert.equal(sim.step(16).output.analog,0);assert.equal(sim.output.pin,0);
 v.value=100;sim.step(16);assert.equal(sim.output.analog,1023);assert.equal(sim.output.pin,255);
});
test('distance threshold, RGB values, servo position, and buzzer pulses have observable effects',()=>{
 let v=normalizeValues('distance',{distance:10,threshold:20}),sim=new CircuitSimulation('distance',v);assert.equal(sim.step(16).output.pin,1);v.distance=25;assert.equal(sim.step(16).output.pin,0);
 sim=new CircuitSimulation('rgb',normalizeValues('rgb',{red:255,green:0,blue:30}));assert.deepEqual(sim.step(16).output.rgb,[255,0,30]);
 sim=new CircuitSimulation('servo',normalizeValues('servo',{sweep:false,angle:135}));assert.equal(sim.step(16).output.angle,135);
 sim=new CircuitSimulation('buzzer',normalizeValues('buzzer',{frequency:880,pulse:100}));assert.equal(sim.step(16).output.frequency,880);assert.equal(sim.step(84).output.frequency,0);
});
test('saved parameters are validated and every circuit generates an exportable sketch',()=>{
 const v=normalizeValues('blink',{on:-1,off:99999,resistance:42,color:'invalid'});assert.equal(v.on,50);assert.equal(v.off,2000);assert.equal(v.resistance,220);assert.equal(v.color,'red');
 for(const c of CIRCUITS){const code=sketchFor(c.id,normalizeValues(c.id));assert.match(code,/void setup\(\)/);assert.match(code,/void loop\(\)/);assert.doesNotMatch(code,/undefined|NaN/);}
});
