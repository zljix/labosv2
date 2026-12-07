import test from 'node:test';
import assert from 'node:assert/strict';
import { blankProject, parsePlcProject } from '../src/plc/legacy/r4/project';
import { compile } from '../src/plc/legacy/r4/program';
import { referenceProgram, referenceWires } from '../src/plc/legacy/r4/exercises';
import { replay } from '../src/plc/legacy/r4/runtime';
import { basicR5Program, basicR5Wires } from '../src/plc/profiles/basic-r5-exercises';
import { initialR5Controls } from '../src/plc/profiles/r5';
import { replayR5, type R5Event } from '../src/plc/profiles/runtime-r5';
import { readVersionedPlcProject, parseR5Project, type R5Project } from '../src/plc/adapters/versioned-project';

const on = { ...initialR5Controls(), main:true, s0:true };
const journal = (changes: Partial<typeof on & { START:boolean; STOP:boolean; S1:boolean; S2:boolean }>[]): R5Event[] =>
  changes.map(change => ({controls:{...on,...change},cycles:1}));
function fixture(language: 'LAD'|'FBD' = 'LAD'): R5Project {
  return {format:'labos-plc-panel',version:2,model:'PLC-700-R5',rubric:2,engineVersion:'2.0.0',
    exercise:'PLC02',language,scanMs:100,wires:basicR5Wires('PLC02'),program:basicR5Program('PLC02'),
    prediction:{output:'1',lamp:'0',terminal:'H1-'},events:journal([{}, {START:true}, {}, {STOP:true}, {START:true,STOP:true}, {START:true}, {}, {START:true}])};
}
for (const language of ['LAD','FBD'] as const) {
  test('R5 E-06 requires a new START in '+language, () => {
    const p = fixture(language);
    const restored = readVersionedPlcProject(JSON.stringify(p));
    assert.deepEqual(restored,p);
    const code = compile(p.program,language);
    const run = replayR5(code,p.wires,p.events);
    assert.deepEqual(run.trace.map(r=>Number(r.outputs.Q1)),[0,1,1,0,0,0,0,1]);
    assert.deepEqual(run.trace.map(r=>Number(r.loads.H1)),[0,1,1,0,0,0,0,1]);
    assert.deepEqual(replayR5(code,p.wires,p.events),run);
    const broken = replayR5(code,p.wires.filter(w=>!w.includes('H1-')),p.events);
    assert.ok(broken.trace.every(r=>!r.loads.H1));
    assert.deepEqual(broken.trace.map(r=>r.outputs.Q1),run.trace.map(r=>r.outputs.Q1));
    const legacy = replay(compile(referenceProgram('PLC02'),language),referenceWires('PLC02'),
      [{controls:{power:true},cycles:1},{controls:{power:true,START:true},cycles:1},
       {controls:{power:true,START:true,STOP:true},cycles:1},{controls:{power:true,START:true},cycles:1}]);
    assert.equal(legacy.trace.at(-1)?.outputs.Q1,true);
  });
  for (const id of ['PLC01','PLC03','PLC04','PLC05'] as const)
    test(id+' R5 preserves the digital reference program in '+language, () => {
      assert.deepEqual(basicR5Program(id),referenceProgram(id));
      assert.doesNotThrow(()=>compile(basicR5Program(id),language));
      assert.deepEqual(basicR5Wires(id),referenceWires(id));
    });
}
test('Versioned parser keeps v1 records separate and rejects inconsistent v2 headers or controls', () => {
  const old = blankProject('PLC01');
  assert.deepEqual(readVersionedPlcProject(JSON.stringify(old)),parsePlcProject(old));
  const p = fixture();
  for (const invalid of [{...p,rubric:1},{...p,scanMs:50},{...p,engineVersion:'unknown'},
    {...p,events:[{controls:{...on,p1:11},cycles:1}]},
    {...p,events:[{controls:{...on,F3:true},cycles:1}]},
    {...p,events:[{controls:on,cycles:3601}]},
    {...p,events:[{controls:on,cycles:1,resetProtection:true}]},
    {...p,series:{normal:[]}}])
    assert.throws(()=>parseR5Project(invalid));
  assert.throws(()=>readVersionedPlcProject(' '.repeat(524289)));
});
test('R5 separates main supply, working branch and actual output loads', () => {
  const p = fixture();
  const run = replayR5(compile(p.program,p.language),p.wires,journal([{}, {START:true}, {s0:false}, {main:false}, {}]));
  assert.equal(run.trace[1].loads.H1,true);
  assert.equal(run.trace[2].branchPowered,false);
  assert.equal(run.trace[2].loads.H1,false);
  assert.deepEqual(run.trace[3].outputs,{});
  assert.equal(run.trace[4].loads.H1,false);
});
