import test from 'node:test';
import assert from 'node:assert/strict';
import { r5ReferenceProgram,r5ReferenceWires } from '../src/plc/profiles/packing-r5';
import { initialR5Controls } from '../src/plc/profiles/r5';
import { parseR5Project,type R5Project } from '../src/plc/adapters/versioned-project';
import { captureR5Experiment,experimentTrace,firstR5Difference } from '../src/plc/adapters/experiments-r5';
import { importStandaloneR5 } from '../src/plc/adapters/standalone-r5';
import { compile } from '../src/plc/legacy/r4/program';
import { replayR5 } from '../src/plc/profiles/runtime-r5';

const controls={...initialR5Controls(),main:true,s0:true};
const events=[{controls,cycles:1},{controls:{...controls,START:true},cycles:1},{controls,cycles:1}];
function project():R5Project{
  return {format:'labos-plc-panel',version:2,model:'PLC-700-R5',rubric:2,engineVersion:'2.0.0',
    scanMs:100,exercise:'PLC01',language:'LAD',wires:r5ReferenceWires('PLC01'),
    program:r5ReferenceProgram('PLC01'),prediction:{output:'',lamp:'',terminal:''},events};
}
test('A/B snapshots preserve separate wiring and replay first divergence after JSON roundtrip',()=>{
  let p=captureR5Experiment(project(),'A');
  p=captureR5Experiment({...p,wires:p.wires.filter(w=>!w.includes('H1-'))},'B');
  const restored=parseR5Project(JSON.parse(JSON.stringify(p)));
  const a=experimentTrace(restored.experiments!.A!),b=experimentTrace(restored.experiments!.B!);
  const diff=firstR5Difference(a,b)!;
  assert.equal(diff.ms,200);
  assert.equal(diff.a!.outputs.Q1,true);assert.equal(diff.b!.outputs.Q1,true);
  assert.equal(diff.a!.loads.H1,true);assert.equal(diff.b!.loads.H1,false);
  assert.equal(firstR5Difference(a,a),undefined);
  assert.throws(()=>parseR5Project({...p,experiments:{A:{...p.experiments!.A!,events:[]}}}));
});
function bundle(networks:unknown[],language:'LAD'|'FBD'='LAD'){
  return {format:'PLC700-program',version:1,language,program:{name:'Example',networks},
    wiring:r5ReferenceWires('PLC01'),template:'e01',origin:'e01',work:{conclusion:'Not a grade'}};
}
const e01={expr:{op:'bit',addr:'%I0.0'},target:'%Q0.0',coil:'coil',fn:null};
test('Standalone E-01 import replays both languages but does not import proof or points',()=>{
  for(const lang of ['LAD','FBD'] as const){
    const p=importStandaloneR5(bundle([e01],lang),'PLC01');
    assert.equal(p.events.length,0);assert.deepEqual(p.prediction,{output:'',lamp:'',terminal:''});
    const rows=replayR5(compile(p.program,p.language),p.wires,events).trace;
    assert.deepEqual(rows.map(r=>Number(r.outputs.Q1)),[0,1,0]);
  }
});
test('Standalone import rejects analog aliases, TP, SET and sequential Q read conflicts',()=>{
  for(const n of [{...e01,expr:{op:'bit',addr:'%I1.0'}},{...e01,fn:{type:'TP',value:1000}},{...e01,coil:'set'}])
    assert.throws(()=>importStandaloneR5(bundle([n]),'PLC01'));
  assert.throws(()=>importStandaloneR5(bundle([e01,{...e01,expr:{op:'bit',addr:'%Q0.0'},target:'%Q0.1'}]),'PLC01'));
});
