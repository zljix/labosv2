import test from 'node:test';
import assert from 'node:assert/strict';
import {strFromU8,unzipSync} from 'fflate';
import {fresh,importDraft,jsonDraft,type Draft} from '../src/grade4/drafts';
import {pathUnit} from '../src/grade4/catalog';
import {report} from '../src/grade4/report';
import {documentOf} from '../src/grade4/school';
import {gradeJob,digest} from '../school/grader/official';
import {publishedRubric,contractDigest} from '../school/grader/contract';
import registry from '../school/grader/profiles.json';
import {pilotSource,pilotInputs} from '../src/grade4/planPilots';

async function grade(d: Draft) {
  const profile=registry.profiles.find(p=>p.taskKey===d.path+'/'+d.unit)!;
  const rubric=publishedRubric(profile), projectJson=JSON.stringify(documentOf(d,'workshop-test'));
  const r=await gradeJob({format:'labosv2-grading-job',version:2,jobId:3,attemptId:4,revision:2,
    profileId:profile.id,checkerVersion:profile.checkerVersion,target:'postaja4',taskKey:profile.taskKey,seed:'a3'.repeat(32),
    projectJson,snapshotHash:digest(projectJson),rubric,rubricHash:'1'.repeat(64),rubricDigest:contractDigest(rubric),
    contractHash:contractDigest(profile.contract)},{root:process.cwd()});
  assert.equal(r.status,'evaluated',JSON.stringify(r));
  return r.points;
}
for(const path of ['iot2','us2'] as const) test(path+' replays delayed samples and grades independently of imported output',async()=>{
  const d=fresh(path,'Z6.6'), work=d.traceWorksheet!, a=work.settings, b={...a,policy:'Najnovije vrijeme mjerenja'};
  const early=path==='us2'?'P1-02':'G2-121';
  assert.equal(await grade(d),0);
  Object.assign(work,{captures:{A:a,B:b,N:b},one:'08:02',two:'2, 08:04',comparison:early+', 08:03',selected:{A:3,B:3}});
  const loaded=importDraft(jsonDraft(d),path,d.unit);
  assert.deepEqual(loaded.traceWorksheet,work);
  assert.throws(()=>importDraft(jsonDraft(d),path==='iot2'?'us2':'iot2',d.unit));
  const xml=strFromU8(unzipSync(report(loaded,pathUnit(path,d.unit)!))['word/document.xml']);
  for(const key of [early,'08:03:12','Neovisna provjera','✓']) assert.ok(xml.includes(key),key);
  assert.equal(await grade(loaded),10);
  work.selected.B=2;
  d.frames=[{input:{},output:{score:10}}];
  assert.equal(await grade(d),8);
});
test('PLC12 has a separate replayable US 2 school assignment',async()=>{
  const d=fresh('us2','PLC12');
  assert.equal(await grade(d),0);
  const a=pilotSource('PLC12','A'),b=pilotSource('PLC12','B'),inputs=pilotInputs('PLC12');
  d.source=b;
  d.experiments={A:{kind:'koraci',source:a,inputs},B:{kind:'koraci',source:b,inputs}};
  Object.assign(d.inputs,{predictionA:'nijedno',predictionB:'100',predictionN:'100',probeRan:'da',
    measuredA:'0',measuredB:'1',firstRow:String(inputs.findIndex(u=>u.vrijeme===100)),reason:'rub pa očitanje'});
  assert.equal(await grade(importDraft(jsonDraft(d),'us2','PLC12')),10);
  d.inputs.measuredB='0';
  assert.equal(await grade(d),8);
});
