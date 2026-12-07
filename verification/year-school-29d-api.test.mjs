import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {join} from 'node:path';
import {cpSync} from 'node:fs';
import {schoolFixture} from './school-http-fixture.mjs';

test('archived physical assignment keys cannot be published',async t=>{
  const f=await schoolFixture(t),staff=await f.make('archive.teacher','teacher');
  const catalog=await staff.client.call('catalog');
  assert.equal(catalog.status,200);
  assert(!catalog.json.catalog.entries.some(e=>e.bench));
  assert(!catalog.json.catalog.gradingProfiles.some(e=>e.kind==='physical-bench'));
  const response=await staff.client.call('publish-task',{taskKey:'iot2/S-Z1.1'});
  assert.equal(response.status,422,response.text);
});
test('legacy physical submissions and grades remain readable after upgrading', {skip:!process.env.LAB_TEST_PRIOR_SCHOOL_ZIP}, async t=>{
  const f=await schoolFixture(t),staff=await f.make('bench.teacher','teacher'),learner=await f.make('bench.student');
  const ok=async(p,status=200)=>{const r=await p;assert.equal(r.status,status,r.text.slice(0,600));return r.json;};
  const install=spawnSync('unzip',['-oq',process.env.LAB_TEST_PRIOR_SCHOOL_ZIP,'-d',f.pkg],{encoding:'utf8'});
  assert.equal(install.status,0,install.stderr);
  const teacher=staff.client,student=learner.client;
  const c=(await ok(teacher.call('create-class',{name:'4.f',schoolYear:'2028/2029'}),201)).class;
  const csv='username;displayName\n'+learner.user.username+';'+learner.user.displayName;
  const preview=await ok(teacher.call('preview-students',{classId:c.id,csv}));
  await ok(teacher.call('import-students',{classId:c.id,csv,previewToken:preview.previewToken,linkExisting:true}));
  const task=(await ok(teacher.call('publish-task',{taskKey:'iot2/S-Z1.1'}),201)).task;
  assert.equal(task.definition.lessonId,'Š-Z1.1');assert.equal(task.rubric.checkerVersion,'29D.1');
  const a=(await ok(teacher.call('create-assignment',{taskVersionId:task.id,classId:c.id,target:'postaja4'}),201)).assignment;
  const begin=()=>ok(student.call('begin-attempt',{assignmentId:a.id}));
  const first=await begin();
  const project=first.snapshot.project;
  project.work.bench={rows:[{label:'Lijevo',first:'112',second:'600'},{label:'Sredina',first:'1010',second:'1200'},{label:'Desno',first:'2012',second:'2400'}],result:'1900'};
  project.work.note='Usporedio sam isti pomak na trima označenim položajima.';
  const send=(w,doc,status=200)=>ok(student.call('save-work',{attemptId:w.attempt.id,expectedRevision:w.snapshot.revision,requestKey:randomUUID(),project:doc}),status);
  async function finish(w,doc){
    const {saved}=await send(w,doc);
    return ok(student.call('finish-attempt',{attemptId:w.attempt.id,expectedRevision:saved.revision,requestKey:randomUUID(),needsEvidence:true}));
  }
  async function drain(){
    for(let i=0;i<12;i++){
      const r=spawnSync(process.execPath,[join(f.pkg,'tools/grade-once.mjs')],{cwd:f.pkg,env:f.env,encoding:'utf8'});
      assert.equal(r.status,0,r.stderr);
      const v=JSON.parse(r.stdout);if(v.status==='idle')return;
      assert.equal(v.status,'evaluated',r.stdout);
    }assert.fail('Red provjera nije ispražnjen.');
  }
  const doc=structuredClone(project);doc.work.attachments=[{name:'../shema',data:'MQ=='}];await send(first,doc,422);
  const locked=await finish(first,project);await drain();
  const grade=w=>ok(student.call('grading&id='+w.attempt.id+'&revision='+w.attempt.revision)).then(s=>s.grading);
  const before=await grade(locked);
  assert.equal(before.grade,null);assert.equal(before.points,null);assert.equal(before.automaticPoints,4);
  assert.deepEqual(before.report.stationEvidence.missing,['Shema','Fotografija sklopa']);
  const review=(w,patch={})=>({attemptId:w.attempt.id,revision:w.attempt.revision,action:'correct',points:null,
    stationScores:{izvedba:4,tumacenje:2},expectedReviewId:0,requestKey:randomUUID(),reason:'Pregled izvedbe i obrazloženja.',...patch});
  await ok(teacher.call('review-work',review(locked)),422);
  await ok(teacher.call('review-work',review(locked,{points:10,stationScores:undefined})),422);
  await ok(student.call('review-work',review(locked)),403);
  const reopen=await ok(teacher.call('reopen-attempt',{attemptId:locked.attempt.id,submissionId:locked.submission.id,
    reason:'Priloži shemu i fotografiju digitalizatora.',requestKey:randomUUID()}));
  const next=await begin();assert.equal(next.attempt.id,reopen.attempt.id);assert.equal(next.reopening.previousAttemptId,first.attempt.id);
  const improved=next.snapshot.project;assert.deepEqual(improved.work.bench,project.work.bench);
  improved.work.attachments=[{name:'shema.pdf',role:'Shema',data:Buffer.from('testna shema').toString('base64')},
    {name:'sklop.jpg',role:'Fotografija sklopa',data:Buffer.alloc(2700000,55).toString('base64')}];
  const final=await finish(next,improved);await drain();
  const decision=review(final,{stationScores:{izvedba:3,tumacenje:2}});
  await ok(teacher.call('review-work',decision));await ok(teacher.call('review-work',decision));
  await ok(teacher.call('review-work',{...decision,stationScores:{izvedba:4,tumacenje:1}}),409);
  const g=await grade(final);assert.equal(g.teacherReview.points,9);assert.equal(g.grade,5);
  assert.deepEqual(g.teacherReview.stationScores,{izvedba:3,tumacenje:2});assert.equal(g.stationReviewPending,false);
  const previous=await ok(teacher.call('attempt&id='+first.attempt.id));assert.equal(previous.submission.id,locked.submission.id);
  assert.equal(previous.snapshot.project.work.attachments?.length??0,0);assert.deepEqual(previous.snapshot.grading,before);
  const report=await ok(teacher.call('achievements&classId='+c.id));
  const row=(report.report??report).rows.find(r=>r.assignment.id===a.id);assert.equal(row.assessment.source,'mixed');assert.equal(row.assessment.points,9);
  const saved = await ok(teacher.call('attempt&id='+final.attempt.id));
  cpSync('.build/school-package',f.pkg,{recursive:true});
  const after=await ok(teacher.call('attempt&id='+final.attempt.id));
  assert.deepEqual(after.snapshot, saved.snapshot);
  assert.deepEqual(after.submission, saved.submission);
  assert.deepEqual(await grade(final), g);
  const upgradedReport = await ok(teacher.call('achievements&classId='+c.id));
  const upgradedRow = (upgradedReport.report??upgradedReport).rows.find(r=>r.assignment.id===a.id);
  assert.deepEqual(upgradedRow.assessment, row.assessment);
  await ok(teacher.call('create-assignment',{taskVersionId:task.id,classId:c.id,target:'postaja4'}),422);
});
