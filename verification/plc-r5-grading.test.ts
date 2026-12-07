import test from 'node:test';
import assert from 'node:assert/strict';
import { diagnostics } from '../src/plc/legacy/r4/course';
import { compile } from '../src/plc/legacy/r4/program';
import { r5ExerciseIds, type R5Project, type R5ExerciseId } from '../src/plc/adapters/versioned-project';
import { r5ReferenceProgram, r5ReferenceWires } from '../src/plc/profiles/packing-r5';
import { gradeR5, r5Scenarios, runR5Scenario } from '../src/plc/profiles/grade-r5';
import { initialR5Controls } from '../src/plc/profiles/r5';
import { replayR5, type R5Event } from '../src/plc/profiles/runtime-r5';

function project(exercise:R5ExerciseId,language:'LAD'|'FBD'):R5Project{
  const d=diagnostics[exercise];
  return {format:'labos-plc-panel',version:2,model:'PLC-700-R5',rubric:2,engineVersion:'2.0.0',scanMs:100,
    exercise,language,program:r5ReferenceProgram(exercise),wires:r5ReferenceWires(exercise),events:[],
    prediction:{output:d.expected[0],lamp:d.expected[1],terminal:d.terminal}};
}
for (const exercise of r5ExerciseIds) for (const language of ['LAD','FBD'] as const){
  test(exercise+' R5 '+language+' ten points, combined physical scenarios',()=>{
    const p=project(exercise,language), result=gradeR5(p);
    assert.equal(result.score,10,JSON.stringify(result.points.filter(x=>!x.passed)));
    assert.equal(result.combined.length,5);
    assert.ok(result.combined.every(x=>x.passed),JSON.stringify(result.combined.filter(x=>!x.passed)));
    assert.equal(gradeR5({...p,prediction:{output:'',lamp:'',terminal:''}}).score,8);
  });
}
test('PLC10 R5 B1 is I8 and STOP keeps count without alarm, in both languages',()=>{
  const results=[];
  for(const language of ['LAD','FBD'] as const){
    const p=project('PLC10',language);
    assert.ok(p.wires.some(([a,b])=>a==='B1-S'&&b==='I8'));
    const code=compile(p.program,language);
    const s=r5Scenarios('PLC10')[2];
    let controls={...initialR5Controls(),main:true,s0:true};
    const events:R5Event[]=s.steps.map(step=>{
      controls={...controls,...step.set};return {controls:{...controls},cycles:step.cycles};
    });
    const trace=replayR5(code,p.wires,events).trace;
    const final=trace.at(-1)!;
    assert.equal(final.count,3);
    assert.equal(final.outputs.Q1,false);
    assert.equal(final.outputs.Q2,true);
    assert.ok(trace.every(row=>!row.outputs.Q3));
    results.push(trace.map(row=>({ms:row.ms,count:row.count,q1:row.outputs.Q1,q2:row.outputs.Q2,q3:row.outputs.Q3,q4:row.outputs.Q4,loads:row.loads})));
    assert.ok(runR5Scenario(code,p.wires,s,true).passed);
  }
  assert.deepEqual(results[0],results[1]);
});
test('R5 faults lower wiring points independently of program points',()=>{
  const p=project('PLC01','LAD');
  const g=gradeR5({...p,wires:p.wires.filter(w=>!w.includes('H1-'))});
  assert.equal(g.score,9);
  assert.equal(g.points[2].passed,false);
  assert.ok(g.points.slice(3,8).every(x=>x.passed));
  assert.ok(g.combined.some(x=>!x.passed));
});
