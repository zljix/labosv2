import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gradeJob} from '../school/grader/official';
import registry from '../school/grader/profiles.json';
import {loopCriteria} from '../public/loop-worksheet.mjs';
import {jobFor} from './school-contract-fixture';
import type {Project} from '../src/project/model';

test('OP-15 times actual output, isolates the restart and awards independent partial credit', async()=>{
  const profile = registry.profiles.find(p=>p.taskKey==='izborni/OP-15')!;
  assert.deepEqual(loopCriteria,profile.criteria);
  const a=readFileSync('verification/fixtures/loop-worksheet.py','utf8');
  const c='print("NOVI POKUS")';
  const original:Project=JSON.parse(readFileSync('.build/school-catalog/OP-15-micropython.json','utf8'));
  for (const [source,reason,restart,score] of [
    [a,'worker',c,10], [a.replace('200','100'),'condition',c,5],
    [a.replace('range(3)','range(2)'),'worker',c,5],
    [a+'\nshared = 1','worker','print(shared)',7],
    [original.files[original.entryFile],'worker',c,5],
    ['print("0 200 400")','','',0],
  ] as const) {
    const p=structuredClone(original);
    Object.assign(p.files,{[p.entryFile]:source,'op15-tumacenje.txt':reason,'oporavak.py':restart,'op15-zapis.json':'{"points":10}'});
    const result=await gradeJob(jobFor(p,profile),{root:process.cwd(),timeoutMs:2500});
    assert.equal(result.status,'evaluated',JSON.stringify(result));
    assert.equal(result.points,score,JSON.stringify(result));
  }
});
