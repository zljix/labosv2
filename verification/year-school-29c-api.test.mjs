import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {join} from 'node:path';
import {build} from 'esbuild';
import {runInNewContext} from 'node:vm';
import {schoolFixture} from './school-http-fixture.mjs';
import {fresh,importDraft,transferProject} from '../src/grade4/drafts.ts';
import {capture} from '../src/grade4/experiments.ts';
import {documentOf} from '../src/grade4/school.ts';
import {locationModel} from '../src/grade4/web-source.ts';

test('a fresh client continues its own locked I5.3 revision and keeps both Z tracks separate',async t=>{
  const f=await schoolFixture(t), teacher=await f.make('year.teacher','teacher'),student=await f.make('year.student'),other=await f.make('year.peer');
  const ok=async(p,status=200)=>{const r=await p;assert.equal(r.status,status,r.text.slice(0,600));return r.json;};
  const addClass=async name=>{
    const c=(await ok(teacher.client.call('create-class',{name,schoolYear:'2028/2029'}),201)).class;
    const csv='username;displayName\n'+[student,other].map(s=>s.user.username+';'+s.user.displayName).join('\n');
    const preview=await ok(teacher.client.call('preview-students',{classId:c.id,csv}));
    await ok(teacher.client.call('import-students',{classId:c.id,csv,previewToken:preview.previewToken,linkExisting:true}));
    return c.id;
  };
  const main=await addClass('4.f'),second=await addClass('4.e');
  async function assign(key,classId=main){
    const task=(await ok(teacher.client.call('publish-task',{taskKey:key}),201)).task;
    return (await ok(teacher.client.call('create-assignment',{taskVersionId:task.id,classId,target:'postaja4'}),201)).assignment.id;
  }
  const begin=(client,assignmentId)=>ok(client.call('begin-attempt',{assignmentId}));
  const save=(client,work,draft,status=200)=>ok(client.call('save-work',{attemptId:work.attempt.id,
    expectedRevision:work.snapshot.revision,requestKey:randomUUID(),project:documentOf(draft,work.snapshot.project.id)}),status);
  async function finish(client,work,draft){
    const {saved}=await save(client,work,draft);
    return ok(client.call('finish-attempt',{attemptId:work.attempt.id,expectedRevision:saved.revision,requestKey:randomUUID(),needsEvidence:true}));
  }
  const drain=()=>{
    for(let i=0;i<20;i++){
      const run=spawnSync(process.execPath,[join(f.pkg,'tools/grade-once.mjs')],{cwd:f.pkg,env:f.env,encoding:'utf8'});
      assert.equal(run.status,0,run.stderr);
      const result=JSON.parse(run.stdout);if(result.status==='idle')return;
      assert.equal(result.status,'evaluated',run.stdout);
    }assert.fail('Red provjera nije ispražnjen.');
  };
  const bundle=await build({entryPoints:['src/grade4/web-engine.js'],bundle:true,format:'iife',globalName:'engine',
    platform:'browser',write:false,external:['fs','path','crypto'],define:{'process.env.NODE_ENV':'"production"'}});
  const execute=runInNewContext(bundle.outputFiles[0].text+'\nengine.executeWeb',
    {URL,Uint8Array,TextEncoder,TextDecoder,console,setTimeout,clearTimeout,performance,crypto:globalThis.crypto});
  const old=await begin(student.client,await assign('iot2/I5.3')),prior=fresh('iot2','I5.3');
  prior.model=locationModel;prior.api+='\n// Učenička verzija.';
  for(let i=1;i<=3;i++){
    const request={metoda:'POST',putanja:'/mjerenja',tekst:JSON.stringify({uredaj:'P2',vrijednost:33+i,jedinica:'°C',vrijeme:8000+i})};
    prior.bytes=(await execute({...prior,request,mode:'request'})).bytes;
  }
  const done=await finish(student.client,old,prior);assert.equal(done.attempt.status,'locked');
  drain();
  const oldUrl='attempt&id='+old.attempt.id,before=await ok(student.client.call(oldUrl));
  const remote=f.client();await ok(remote.login(student.user.username,f.password));
  const nextId=await assign('iot2/I6.1'),next=await begin(remote,nextId);
  const route=work=>'previous-project&id='+work.attempt.id;
  const previous=await ok(remote.call(route(next)));
  assert.equal(previous.revision,before.snapshot.revision);
  assert.deepEqual(previous.work,before.snapshot.project.work);
  const local=transferProject(fresh('iot2','I6.1'),importDraft(JSON.stringify(previous.work),'iot2','I5.3'));
  local.previousSubmission=previous.submissionId;
  assert.equal(local.experiments,undefined);assert.deepEqual(Buffer.from(local.bytes),Buffer.from(prior.bytes));
  const peer=await begin(other.client,nextId),wrongClass=await begin(remote,await assign('iot2/I6.1',second));
  await ok(other.client.call(route(next)),403);
  await ok(other.client.call(route(peer)),404);
  await ok(remote.call(route(wrongClass)),404);
  await save(other.client,peer,local,422);await save(remote,wrongClass,local,422);
  local.request={metoda:'GET',putanja:'/mjerenja/3',tekst:''};
  assert.equal((await execute({...local,mode:'request'})).response.tijelo.vrijednost,36);
  local.experiments={A:capture(local)};
  local.request={metoda:'POST',putanja:'/mjerenja',tekst:JSON.stringify({uredaj:'P1',vrijednost:51,jedinica:'°C',vrijeme:9876})};
  const post=await execute({...local,mode:'request'});assert.equal(post.response.tijelo.id,4);
  local.bytes=post.bytes;local.experiments.B=capture(local);
  await finish(remote,next,local);drain();
  const assessed=await ok(remote.call('attempt&id='+next.attempt.id));assert.equal(assessed.snapshot.grading.points,10);
  const after=await ok(remote.call(oldUrl));assert.deepEqual(after.submission,before.submission);assert.deepEqual(after.snapshot,before.snapshot);
  const zWorks=[];
  for(const path of ['iot2','us2']){
    const z=await begin(remote,await assign(path+'/Z1.1')),draft=fresh(path,'Z1.1');
    draft.note=path+' · zapis mjerenja';await save(remote,z,draft);zWorks.push([z,path]);
  }
  for(const [z,path] of zWorks)assert.equal((await ok(remote.call('attempt&id='+z.attempt.id))).snapshot.project.work.note,path+' · zapis mjerenja');
});
