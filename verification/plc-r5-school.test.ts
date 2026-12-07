import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import profiles from '../school/grader/profiles.json';
import { gradeJob,digest } from '../school/grader/official';
import { contractDigest,publishedRubric } from '../school/grader/contract';
import { diagnostics } from '../src/plc/legacy/r4/course';
import { blankProject } from '../src/plc/project';
import { createR5Project,r5Course,r5LessonSteps } from '../src/plc/profiles/course-r5';
import { r5Scenarios,gradeR5 } from '../src/plc/profiles/grade-r5';
import { initialR5Controls } from '../src/plc/profiles/r5';
import { captureR5Experiment } from '../src/plc/adapters/experiments-r5';
import { r5ExerciseIds,type R5Project,type R5ExerciseId } from '../src/plc/adapters/versioned-project';
import { openSchoolPanel,queueSchoolProject,deliverSchoolProject,schoolRecord,matchesSchoolPanel } from '../src/plc/school';
import { loadR5Draft,saveR5Draft } from '../src/plc/drafts-r5';
import type { SchoolApi } from '../src/platform/schoolSync';

const root=process.cwd();
function solution(id:R5ExerciseId,language:R5Project['language']):R5Project{
  const p=createR5Project(id,language,true),d=diagnostics[id];
  p.prediction={output:d.expected[0],lamp:d.expected[1],terminal:d.terminal};
  return p;
}
function withEvidence(p:R5Project):R5Project{
  for(const [key,n] of [['A',0],['B',1]] as const){
    let controls={...initialR5Controls(),main:true,s0:true};
    const events=r5Scenarios(p.exercise)[n].steps.map(s=>{
      controls={...controls,...s.set};return {controls:{...controls},cycles:s.cycles};
    });
    p=captureR5Experiment({...p,events},key);
  }
  return p;
}
function job(p:R5Project|ReturnType<typeof blankProject>,target:string,id:R5ExerciseId=p.exercise as R5ExerciseId){
  const profile=profiles.profiles.find(x=>x.taskKey==='plc-r5/'+id)!;
  const rubric=publishedRubric(profile),projectJson=JSON.stringify(p);
  return {format:'labosv2-grading-job',version:2,profileId:profile.id,jobId:21,attemptId:22,revision:3,
    target,taskKey:profile.taskKey,rubric,checkerVersion:profile.checkerVersion,rubricHash:'1'.repeat(64),
    rubricDigest:contractDigest(rubric),contractHash:contractDigest(profile.contract),seed:'b'.repeat(64),
    projectJson,snapshotHash:digest(projectJson)};
}
test('six R5 school plans keep 90 minutes and separate immutable R4/R5 starters',()=>{
  assert.equal(r5Course.length,6);
  assert.equal(r5LessonSteps.reduce((n,s)=>n+s.minutes,0),90);
  for(const id of r5ExerciseIds){
    const legacy=profiles.profiles.find(p=>p.taskKey==='plc-r4/'+id)!;
    const profile=profiles.profiles.find(p=>p.taskKey==='plc-r5/'+id)!;
    assert.equal(legacy.checkerVersion,'27A.1');
    assert.equal(profile.checkerVersion,'PLC-R5.1');
    assert.equal(profile.criteria.reduce((n,c)=>n+c.maxPoints,0),10);
    assert.deepEqual(profile.targets,['plc-lad','plc-fbd','plc-choice']);
    assert.equal(createR5Project(id,'LAD').model,'PLC-700-R5');
    assert.equal(blankProject(id).model,'PLC-700-R4');
  }
});
test('official R5 grader independently replays all twelve reference programs and reports the saved experiments',async()=>{
  for(const id of r5ExerciseIds)for(const lang of ['LAD','FBD'] as const){
    const p=withEvidence(solution(id,lang)),local=gradeR5(p);
    for(const target of ['plc-'+lang.toLowerCase(),'plc-choice']){
      const report=await gradeJob(job(p,target),{root});
      assert.equal(report.status,'evaluated',JSON.stringify(report));
      assert.equal(report.points,10);assert.equal(report.provenance.model,'PLC-700-R5');
      assert.equal(report.provenance.rubric,2);assert.equal(report.provenance.language,lang);
      assert.ok(report.provenance.experimentCycles.A>0&&report.provenance.experimentCycles.B>0);
      assert.deepEqual(report.criteria.map((c:any)=>[c.description,c.passed]),local.points.map(c=>[c.label,c.passed]));
    }
  }
  const p=withEvidence(solution('PLC02','FBD')),partial={...p,wires:p.wires.filter(w=>!w.includes('H1-'))};
  assert.equal((await gradeJob(job(partial,'plc-choice'),{root})).points,9);
  assert.equal((await gradeJob(job(p,'plc-lad'),{root})).status,'program_error');
  assert.equal((await gradeJob(job(blankProject('PLC02'),'plc-choice','PLC02'),{root})).status,'program_error');
  assert.equal((await gradeJob({...job(p,'plc-choice'),contractHash:'0'.repeat(64)},{root})).status,'unsupported');
});
test('R5 school offline queue is version-bound and repeats lost save/finish replies exactly once',async()=>{
  Object.defineProperty(globalThis,'location',{configurable:true,value:new URL('https://example.test/labos-r5/')});
  const cache=new Map<string,string>();
  Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{setItem:(k:string,v:string)=>cache.set(k,v),
    getItem:(k:string)=>cache.get(k)??null,removeItem:(k:string)=>cache.delete(k)}});
  let p=withEvidence(solution('PLC02','FBD')),revision=1,locked=false,saveKey='',finishKey='',loseSave=true,loseFinish=true;
  const snapshot=()=>({snapshot:{revision,project:{...p,id:'r5-doc',target:'plc-fbd'},grading:{status:'queued'}},
    attempt:{studentId:91,id:81,status:locked?'locked':'in_progress'},assignment:{id:71,target:'plc-fbd',task:{definition:{set:'plc-r5'}}},
    submission:locked?{id:441,word:{name:'R5.docx'}}:null});
  const api={session:async(id?:number)=>{if(id!==undefined)assert.equal(id,91);return {user:{id:91,role:'student'}};},
    request:async(action:string,body:any)=>{
      if(action==='begin-attempt')return snapshot();
      if(action==='save-work'){
        assert.equal(body.expectedRevision,1);assert.equal(body.project.model,'PLC-700-R5');assert.equal(body.project.id,'r5-doc');
        assert.equal(body.project.rubric,2);assert.ok(body.project.experiments.A&&body.project.experiments.B);
        if(saveKey)assert.equal(body.requestKey,saveKey);else{saveKey=body.requestKey;revision++;}
        if(loseSave){loseSave=false;throw Error('lost save');}
        return {saved:{revision}};
      }
      assert.equal(action,'finish-attempt');assert.equal(body.expectedRevision,2);assert.equal(body.word.name,'R5.docx');
      if(finishKey)assert.equal(body.requestKey,finishKey);else{finishKey=body.requestKey;locked=true;}
      if(loseFinish){loseFinish=false;throw Error('lost finish');}return snapshot();
    }};
  const {state}=await openSchoolPanel(71,api as unknown as SchoolApi);assert.ok(state);
  assert.equal(matchesSchoolPanel(blankProject('PLC02','FBD'),state.baseline,state.target),false);
  assert.equal(matchesSchoolPanel({...p,language:'LAD'},state.baseline,state.target),false);
  assert.throws(()=>queueSchoolProject(state,{...p,experiments:undefined},true),/oba pokusa/);
  await assert.rejects(queueSchoolProject(state,blankProject('PLC02','FBD'),false),/zadanu/);
  await queueSchoolProject(state,p,true,{name:'R5.docx',base64:'test'});
  await assert.rejects(deliverSchoolProject(state.key,api),/lost save/);
  await assert.rejects(deliverSchoolProject(state.key,api),/lost finish/);
  assert.equal((await schoolRecord(state.key))?.pending?.savedRevision,2);
  const closed=await deliverSchoolProject(state.key,api);
  assert.equal(closed?.locked,true);assert.equal(closed?.submissionId,441);assert.equal(closed?.pending,undefined);
  assert.equal(closed?.baseline.model,'PLC-700-R5');assert.equal(revision,2);assert.notEqual(saveKey,finishKey);
  const first=await saveR5Draft('skola/91/81',p,0);assert.equal(first,1);
  assert.deepEqual((await loadR5Draft('skola/91/81'))?.project,p);
  await assert.rejects(saveR5Draft('skola/91/81',p,0),/Druga kartica/);
});
