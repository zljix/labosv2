import test from 'node:test';
import assert from 'node:assert/strict';
import { blankProject, parsePlcProject } from '../src/plc/project';
import { emptyPacking, packingRows } from '../src/plc/packingWorksheet';

test('10 ms profile keeps the counter at STOP, ignores a held B1 at a new START and separates RESET',()=>{
  const a=packingRows('A',true), b=packingRows('B',true), reset=packingRows('RESET',true);
  assert.equal(a.find((r,i)=>r.belt!==b[i].belt)?.ms,50);
  assert.deepEqual(b.slice(4,8).map(r=>[r.cv,r.run]),[[2,true],[2,false],[2,false],[2,true]]);
  assert.deepEqual([b[9].cv,b[9].belt,b[9].full],[3,false,true]);
  assert.deepEqual([reset[5].cv,reset[5].belt,reset[9].cv,reset[9].belt,reset[9].full],[0,false,1,true,false]);
  assert.deepEqual(b,packingRows('B',true));
  const open=packingRows('A',false);
  assert.ok(open[5].belt && !open[5].motor);
  assert.deepEqual(a.map(r=>r.cv),open.map(r=>r.cv));
});
test('PLC10 work, including a recorded open motor lead, round-trips with original program and panel',()=>{
  const project=blankProject('PLC10','FBD');
  assert.deepEqual(parsePlcProject(project),project);
  project.packing={...emptyPacking(),cycle:9,runs:{A:false,B:true,RESET:true},conclusion:'CV = 1 po resetu.'};
  assert.deepEqual(parsePlcProject(JSON.parse(JSON.stringify(project))),project);
  assert.throws(()=>parsePlcProject({...project,packing:{...project.packing,cycle:11}}));
});
