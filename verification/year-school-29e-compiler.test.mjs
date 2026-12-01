import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {schoolFixture} from './school-http-fixture.mjs';
import {arduinoExampleProject} from '../src/runtime/arduinoExamples.ts';
import {s3ExampleProject} from '../src/runtime/s3Examples.ts';
import {UNO,NANO} from '../src/boards/profiles.ts';
import {validateArtifact} from '../public/arduino-contract.mjs';

test('installed school compiler builds original and edited Arduino examples for all three boards',{timeout:240000},async t=>{
  const f=await schoolFixture(t,{compiler:true});
  const worker=spawn(process.execPath,[join(f.pkg,'tools/compiler-worker.mjs')],{cwd:f.pkg,env:f.env,stdio:['ignore','pipe','pipe']});
  let log='';worker.stdout.on('data',v=>log+=v);worker.stderr.on('data',v=>log+=v);
  const closed=once(worker,'close');t.after(async()=>{worker.kill('SIGTERM');await closed;});
  async function until(fn){const end=Date.now()+90000;while(Date.now()<end){const v=await fn();if(v)return v;if(worker.exitCode!==null)break;await new Promise(r=>setTimeout(r,200));}assert.fail(log.slice(-2000)||'Provjera nije dovršena.');}
  await until(()=>log.includes('"readiness"'));
  for(const [name,project] of [['uno',arduinoExampleProject('blink',UNO)],['nano',arduinoExampleProject('blink',NANO)],['s3',s3ExampleProject('blink')]]){
    const student=await f.make('pilot.'+name);
    const hashes=[];
    for(const edited of [false,true]){
      if(edited){const before=project.files['main.ino'];project.files['main.ino']=before.replace(/delay\(\d+\)/,'delay(713)');assert.notEqual(before,project.files['main.ino']);}
      const reply=await student.client.call('compile',{requestKey:randomUUID(),node:'A',project});
      assert.equal(reply.status,200,reply.text.slice(0,250)+' '+log.slice(0,600));
      const done=await until(async()=>{const r=await student.client.call('compile-status&id='+reply.json.job.id);
        assert.equal(r.status,200);return !['queued','running'].includes(r.json.job.status)&&r.json.job;});
      assert.equal(done.status,'compiled',JSON.stringify(done).slice(0,400));await validateArtifact(project,done.result.artifact);
      hashes.push(done.result.artifact.hex??done.result.artifact.wasm);
    }
    assert(hashes.every(h=>typeof h==='string'&&h.length>0));assert.notEqual(hashes[0],hashes[1]);
  }
});
