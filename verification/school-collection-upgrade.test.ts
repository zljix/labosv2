import test from 'node:test';
import assert from 'node:assert/strict';
import {cpSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {resolve} from 'node:path';
import {schoolFixture} from './school-http-fixture.mjs';
import {gradeJob} from '../school/grader/official';
test('Otvoreni i zaključani rad iz beta 4 preživljavaju nadogradnju, a nova dodjela daje 8/10', {skip:!process.env.LAB_PREVIOUS_SCHOOL_ROOT||!process.env.LAB_ARDUINO_CLI,timeout:235000},async t=>{
  const f=await schoolFixture(t),teacher=await f.make('upgrade.teacher','teacher'),student=await f.make('upgrade.first'),second=await f.make('upgrade.second');
  const before=resolve(process.env.LAB_PREVIOUS_SCHOOL_ROOT!),after=process.cwd();
  const deploy=(root:string)=>cpSync(root+'/.build/school-package',f.pkg,{recursive:true,force:true});
  const ok=async(p:any,status=200)=>{const r=await p;assert.equal(r.status,status,r.text);return r.json;};
  deploy(before);
  const group=(await ok(teacher.client.call('create-class',{name:'4.f probni',schoolYear:'2026/2027'}),201)).class;
  const csv='username;displayName\n'+[student,second].map(p=>p.user.username+';'+p.user.displayName).join('\n');
  const preview=await ok(teacher.client.call('preview-students',{classId:group.id,csv}));
  await ok(teacher.client.call('import-students',{classId:group.id,csv,previewToken:preview.previewToken,linkExisting:true}));
  async function assign(version:number) {
    const catalog=(await ok(teacher.client.call('catalog'))).catalog;
    const key='urs-lv/LV01',profileId=catalog.entries.find((d:any)=>d.key===key).gradingSupport.nano.profileId;
    assert.equal(profileId,'26C-urs-lv-LV01@'+version);
    const task=(await ok(teacher.client.call('publish-task',{taskKey:key,gradingProfile:profileId}),201)).task;
    return (await ok(teacher.client.call('create-assignment',{classId:group.id,taskVersionId:task.id,target:'nano'}),201)).assignment;
  }
  async function record(a:any,version:number,root:string) {
    const attempt=await ok(student.client.call('begin-attempt',{assignmentId:a.id})),id=attempt.attempt.id,p=attempt.snapshot.project;
    const setup='void setup(){pinMode(13,OUTPUT);}',blink='digitalWrite(13,HIGH);delay(200);digitalWrite(13,LOW);delay(200);';
    p.files['P1-program.txt']=setup+'void loop(){'+blink+'}';
    p.files['P2-program.txt']=setup+'void loop(){for(byte i=0;i<2;i++){'+blink+'}delay(1000);}';
    p.files['P3-program.txt']=setup+'void loop(){for(byte i=0;i<3;i++){'+blink+'}delay(600);}';
    const saved=(await ok(student.client.call('save-work',{attemptId:id,expectedRevision:1,requestKey:randomUUID(),project:p}))).saved;
    assert.equal(saved.revision,2);
    await ok(student.client.call('request-grade',{attemptId:id,expectedRevision:2,requestKey:randomUUID()}));
    const priv=(command:string,body?:any)=>{const r=f.gradingCommand(command,body);assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout);};
    let confirmed=false;
    for(let i=0;i<5;i++){
      const job=priv('claim').job;if(!job)break;
      const report=await gradeJob(job,{root,compile:true,cli:process.env.LAB_ARDUINO_CLI,data:after+'/avr-env/data'});
      priv('complete',{jobId:job.jobId,lease:job.lease,report});
      if(job.attemptId===id&&job.revision===2){assert.equal(report.points,version===1?6:8,JSON.stringify(report));confirmed=true;break;}
    }
    assert(confirmed);
    const result=(await ok(student.client.call('grading&id='+id+'&revision=2'))).grading;
    assert.equal(result.grade,version===1?2:4);
    const sealed=await ok(student.client.call('finish-attempt',{attemptId:id,expectedRevision:2,requestKey:randomUUID(),needsEvidence:true}));
    return sealed;
  }
  const original=await assign(1);
  const oldWork=await ok(second.client.call('begin-attempt',{assignmentId:original.id}));
  const saved=await record(original,1,before);
  deploy(after);
  const migrate=f.command('migrate');assert.equal(migrate.status,0,migrate.stderr);
  const continued=await ok(second.client.call('begin-attempt',{assignmentId:original.id}));
  assert.equal(continued.attempt.id,oldWork.attempt.id);assert.equal(continued.snapshot.contentHash,oldWork.snapshot.contentHash);
  assert.equal(continued.assignment.task.rubric.profileId,'26C-urs-lv-LV01@1');
  const current=await assign(2);await record(current,2,after);
  const old=await ok(student.client.call('attempt&id='+saved.attempt.id));
  assert.equal(old.submission.id,saved.submission.id);assert.equal(old.snapshot.contentHash,saved.snapshot.contentHash);
  assert.equal(old.submission.grading.points,6);assert.equal(old.submission.grading.grade,2);
});
