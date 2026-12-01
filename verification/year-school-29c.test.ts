import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fourthYear } from '../src/putanje/plan';
import { plcRequired } from '../src/grade4/catalog';
import { capture } from '../src/grade4/experiments';
import { fresh } from '../src/grade4/drafts';
import { documentOf, schoolDraft } from '../src/grade4/school';
import { locationModel } from '../src/grade4/web-source';
import { schoolYearCoverage } from '../scripts/year-school-coverage';
import registry from '../school/grader/profiles.json';
import { gradeJob, digest } from '../school/grader/official';
import { contractDigest, publishedRubric } from '../school/grader/contract';

const entries=JSON.parse(readFileSync('.build/school-catalog/catalog.json','utf8')).entries;
test('all regular simulated lessons open the matching school starter and rubric',()=>{
  const rows=schoolYearCoverage(entries);
  for(const path of ['iot2','us2'] as const){
    const lessons=fourthYear(path).filter(l=>l.kind!=='postaja');
    assert.equal(lessons.length,path==='iot2'?57:42);
    assert.deepEqual(lessons.filter(l=>l.kind==='plc').map(l=>l.id),path==='iot2'?[]:plcRequired);
    for(const l of lessons){
      const key=(l.kind==='plc'?'plc-r4':path)+'/'+l.id;
      const entry=entries.find((e:any)=>e.key===key);
      assert(rows.some(r=>r[11]===key&&r[10]==='Zasebna dodjela'));
      if(l.kind==='plc'){assert(entry.targets.includes('plc-choice'));continue;}
      assert.equal(entry.minutes,90);
      const d=schoolDraft(JSON.parse(readFileSync('.build/school-catalog/'+entry.templates.postaja4,'utf8')));
      assert.equal(d.path,path);assert.equal(d.unit,l.id);
      const profile=registry.profiles.find(p=>p.id===entry.gradingSupport.postaja4.profileId)!;
      assert.equal(profile.taskKey,key);
      assert.equal(profile.criteria.reduce((sum,c)=>sum+c.maxPoints,0),10);
    }
  }
});

async function scoreDraft(d:ReturnType<typeof fresh>){
  const profile=registry.profiles.find(p=>p.taskKey===d.path+'/'+d.unit)!;
  const rubric=publishedRubric(profile);
  const projectJson=JSON.stringify(documentOf(d,'document-test'));
  const result=await gradeJob({format:'labosv2-grading-job',version:2,jobId:3,attemptId:4,revision:2,
    profileId:profile.id,checkerVersion:profile.checkerVersion,target:'postaja4',taskKey:profile.taskKey,seed:'c1'.repeat(32),
    projectJson,snapshotHash:digest(projectJson),rubric,rubricHash:'1'.repeat(64),rubricDigest:contractDigest(rubric),
    contractHash:contractDigest(profile.contract)},{root:process.cwd()});
  assert.equal(result.status,'evaluated',JSON.stringify(result));return result.points;
}

test('I6.1 independently replays GET, POST and both reads, with no credit for a copied project alone',async()=>{
  const d=fresh('iot2','I6.1');d.model=locationModel;
  const score=()=>scoreDraft(d);
  assert.equal(await score(),0);
  d.request={metoda:'GET',putanja:'/mjerenja/2',tekst:''};d.experiments={A:capture(d)};
  assert.equal(await score(),3);
  d.request={metoda:'POST',putanja:'/mjerenja',tekst:JSON.stringify({uredaj:'P1',vrijednost:'31',jedinica:'°C',vrijeme:4311})};
  d.experiments.B=capture(d);assert.equal(await score(),3);
  d.request.tekst=d.request.tekst.replace('"31"','31');d.experiments.B=capture(d);assert.equal(await score(),10);
  d.request={metoda:'GET',putanja:'/mjerenja/999',tekst:''};d.experiments.A=capture(d);assert.equal(await score(),0);
});

test('I5.3 grades the learner’s ORM change on the migrated model',async()=>{
  const d=fresh('iot2','I5.3');d.model=locationModel;
  d.experiments={A:capture(d)};
  d.orm='const rep=baza.getRepository("Mjerenje");const red=await rep.findOneByOrFail({id:1});red.vrijednost+=2;await rep.save(red);return red;';
  d.experiments.B=capture(d);
  assert.equal(await scoreDraft(d),10);
});
test('both tracks grade the Z1.2 boundary using their own bound snapshots',async()=>{
  for(const path of ['iot2','us2'] as const){
    const d=fresh(path,'Z1.2');
    const inputs=[{x:265,y:100,dodir:true,vrijeme:1000}];
    d.experiments={A:{kind:'koraci',source:d.source,inputs}};
    d.source=d.source.replace('u.x <= 250','u.x <= 275');
    d.experiments.B={kind:'koraci',source:d.source,inputs};
    assert.equal(await scoreDraft(d),10);
  }
});
