import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {schoolFixture} from './school-http-fixture.mjs';

test('school confirms only a received receipt and a lost acknowledgement is retried once', {timeout:120000},async t=>{
  const f=await schoolFixture(t),teacher=await f.make('receipt.teacher','teacher'),student=await f.make('receipt.pupil');
  const ok=async(p,status=200)=>{const r=await p;assert.equal(r.status,status,r.text.slice(0,200));return r.json;};
  const c=(await ok(teacher.client.call('create-class',{name:'4.f',schoolYear:'2028/2029'}),201)).class;
  const csv='username;displayName\n'+student.user.username+';'+student.user.displayName;
  const preview=await ok(teacher.client.call('preview-students',{classId:c.id,csv}));
  await ok(teacher.client.call('import-students',{classId:c.id,csv,previewToken:preview.previewToken,linkExisting:true}));
  const task=(await ok(teacher.client.call('publish-task',{taskKey:'iot2/Z1.1'}),201)).task;
  const assignment=(await ok(teacher.client.call('create-assignment',{taskVersionId:task.id,classId:c.id,target:'postaja4'}),201)).assignment;
  const child=spawn('python',['verification/year-school-29e-receipt.py'],{stdio:['pipe','ignore','pipe']});
  let error='';child.stderr.on('data',v=>error+=v);
  const closed=once(child,'close');child.stdin.end(JSON.stringify({origin:f.origin,username:student.user.username,password:f.password,assignment:assignment.id}));
  assert.equal((await closed)[0],0,error);
  const state=await ok(student.client.call('begin-attempt',{assignmentId:assignment.id}));
  assert.equal(state.attempt.status,'locked');assert.equal(state.snapshot.revision,2);
  assert.equal(state.snapshot.project.work.note,'Pokus s dodirom spremljen tijekom prekida veze.');
  const {A,B} = state.snapshot.project.work.experiments;
  assert.equal(B.inputs.length, A.inputs.length+1);
  assert.deepEqual(B.inputs.slice(0,-1), A.inputs);
  assert.match(state.submission.word.name, /\.docx$/i);
  assert.equal(f.sql('SELECT COUNT(*) AS n FROM school_submissions WHERE attempt_id=?',[state.attempt.id])[0].n,1);
});
