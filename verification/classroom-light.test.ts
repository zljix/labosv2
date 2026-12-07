import test from 'node:test';
import assert from 'node:assert/strict';
import { unzipSync, strFromU8 } from 'fflate';
import { classroomEvidence, classroomMeasures, classroomTrace, emptyClassroomWork, firstLightDifference, samplesFor } from '../src/dvosati/classroomLight';
import { readStation, stationAssess } from '../src/dvosati/station';
import { fresh, jsonDraft, importDraft } from '../src/grade4/drafts';
import { report } from '../src/grade4/report';
import { pathUnit } from '../src/grade4/catalog';

test('R isolates the changed lower limit, counts transitions and measures from the first entry', () => {
  const a = classroomTrace(samplesFor('R-A'),250);
  const b = classroomTrace(samplesFor('R-B'),295);
  assert.deepEqual(a.map(r=>+r.single),[0,1,0,1,0,1,1,0,1]);
  assert.deepEqual(a.map(r=>+r.dual),[0,0,0,0,0,1,1,0,0]);
  assert.deepEqual(b.map(r=>+r.dual),[0,1,1,1,1,1,1,0,1]);
  const m = [classroomMeasures(a,'single'),classroomMeasures(a,'dual'),classroomMeasures(b,'dual')];
  assert.deepEqual(m.map(x=>[x.switches,x.elapsed]),[[7,0],[2,4],[3,0]]);
  assert.equal(firstLightDifference({...emptyClassroomWork(),lower:295,trials:{'R-A':{ran:true,predicted:'5'},'R-B':{ran:true,predicted:'1'}}}),1);
});
test('N includes equality at both thresholds, M remembers the actual manually forced output', () => {
  const n = classroomTrace(samplesFor('N'),295);
  assert.deepEqual(n.map(r=>+r.dual),[0,0,0,1,1,0]);
  assert.equal(classroomMeasures(n,'dual').elapsed,2);
  const m = classroomTrace(samplesFor('M'),250);
  assert.deepEqual(m.map(r=>+r.dual),[0,1,1,0,0,0]);
  assert.equal(m[4].single,true);
  assert.equal(classroomMeasures(classroomTrace([[1,299],[0,200],[1,200]],295),'dual').elapsed,null);
});
test('completed workshop survives normal draft and Word export and preserves original assessment', () => {
  const d=fresh('us2','U9.3');
  const w={...emptyClassroomWork(),lower:295,marked:'1',conclusion:'Provjera u skladištu i prodavaonici',trials:{
    M:{ran:true,predicted:'2'},'R-A':{ran:true,predicted:'5'},'R-B':{ran:true,predicted:'1'},N:{ran:true,predicted:'3'},
  }};
  const before=stationAssess('U9.3',d.station!);
  d.station!.classroom=w;
  const restored=importDraft(jsonDraft(d),'us2','U9.3');
  assert.deepEqual(restored.station?.classroom,w);
  assert.deepEqual(stationAssess('U9.3',restored.station!),before);
  assert.equal(classroomEvidence(w).length,4);
  const doc = strFromU8(unzipSync(report(restored,pathUnit('us2','U9.3')!))['word/document.xml']);
  for (const term of ['N · početno Q = 0','295/350 lx','R-A/R-B','Provjera u skladištu']) assert.ok(doc.includes(term));
  assert.throws(()=>readStation({ops:[],answer:'',classroom:{...w,lower:999}},'U9.2'));
  assert.deepEqual(readStation({ops:[],answer:'stariji zapis'},'U9.2'),{ops:[],answer:'stariji zapis'});
});
