import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// @ts-expect-error jsdom is a test-only dependency without bundled TypeScript declarations.
import { JSDOM } from 'jsdom';
import { jacks } from '../src/plc/legacy/r4/panel';
import { r5Jacks, r5Addresses, initialR5Controls, rawAnalog, solveR5Circuit, validateR5Wires } from '../src/plc/profiles/r5';
import { referenceWires } from '../src/plc/legacy/r4/exercises';

test('R5 socket identity is compatible with R4 but geometry is the 0.55 reference', () => {
  assert.equal(r5Jacks.length, 76);
  assert.deepEqual(r5Jacks.map(x => x.tag), jacks.map(x => x.tag));
  const moved = r5Jacks.filter((x, i) => x.x !== jacks[i].x || x.y !== jacks[i].y);
  assert.equal(moved.length, 20);
  assert.ok(moved.every(x => x.y === 309));
  assert.equal(r5Addresses.I1, '%I0.0');
  assert.equal(r5Addresses.I8, '%I0.7');
  assert.equal(r5Addresses.Q4, '%Q0.3');
  assert.equal(r5Addresses.AI0, '%IW64');
  assert.equal(r5Addresses.AI1, '%IW66');
  assert.throws(() => validateR5Wires([['L1','I9']]));
  assert.throws(() => validateR5Wires([['L1','I1'],['I1','L1']]));
});
test('R5 analog readings depend on the working branch and preserve threshold values', () => {
  assert.deepEqual([0,2.5,5,7.5,10].map(v=>rawAnalog(v,true)),[0,6912,13824,20736,27648]);
  assert.equal(rawAnalog(10,false),0);
  assert.throws(()=>rawAnalog(NaN,true));
  assert.throws(()=>rawAnalog(10.1,true));
  const controls = { ...initialR5Controls(), main:true, s0:true, p1:5, p2:10 };
  assert.deepEqual(solveR5Circuit([], controls, {}).analog, {AI0:13824, AI1:27648});
  assert.deepEqual(solveR5Circuit([], {...controls,s0:false}, {}).analog, {AI0:0, AI1:0});
  assert.deepEqual(solveR5Circuit([], {...controls,main:false}, {}).analog, {AI0:0, AI1:0});
});
test('R5 separates coil command, open load and the protection latch', () => {
  const wires = referenceWires('PLC02');
  const controls = {...initialR5Controls(), main:true, s0:true, START:true, p1:5};
  const command = {Q1:true};
  const good = solveR5Circuit(wires,controls,command);
  assert.equal(good.electrical.inputs.I1,true);
  assert.equal(good.electrical.inputs.I2,true);
  assert.equal(good.electrical.loads.H1,true);
  const broken = solveR5Circuit(wires.filter(w=>!w.includes('H1-')), controls,command);
  assert.equal(broken.electrical.loads.H1,false);
  const fault = solveR5Circuit([...wires,['L1','M1']],controls,command);
  assert.equal(fault.protectionTripped,true);
  assert.equal(fault.branchPowered,false);
  assert.equal(fault.analog.AI0,0);
  assert.equal(solveR5Circuit(wires,controls,command,fault,true).branchPowered,false);
  const off = solveR5Circuit(wires,{...controls,s0:false},command,fault);
  assert.equal(off.protectionTripped,true);
  const reset = solveR5Circuit(wires,{...controls,s0:false},command,off,true);
  assert.equal(reset.protectionTripped,false);
  assert.equal(solveR5Circuit(wires,controls,command,reset).electrical.loads.H1,true);
});

test('R5 source SVG contains the exact centres of all 76 front sockets',()=>{
  const svg=new JSDOM(readFileSync('src/plc/panel-r5.svg','utf8'),{contentType:'image/svg+xml'}).window.document;
  assert.equal(svg.querySelectorAll('[data-jack]').length,76);
  for(const jack of r5Jacks){
    const group=svg.querySelector('[data-jack="'+jack.tag+'"]');
    assert.ok(group?.querySelector('circle[cx="'+jack.x+'"][cy="'+jack.y+'"]'),jack.tag);
  }
  assert.ok(svg.querySelector('#potDial0')&&svg.querySelector('#potDial1')&&svg.querySelector('#r5Hmi'));
});
