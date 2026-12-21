import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, mkdirSync, writeFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {snapshot, differences} from '../scripts/check-shared-source.mjs';

test('Usporedba obuhvaća izmjene, brisanje, dodavanje i način datoteke', t=>{
  const dir=mkdtempSync(join(tmpdir(),'labos-test-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('git',args,{cwd:dir,encoding:'utf8'}).trim();
  const tree=()=>{ git('add','-A'); return snapshot(dir,git('write-tree')); };
  const write=(path,data)=>writeFileSync(join(dir,path),data);
  git('init','--quiet');
  for(const path of ['src/putanje','school/app','docs','dist','.github/workflows']) mkdirSync(join(dir,path),{recursive:true});
  assert.throws(tree,/obvezni/);
  write('package.json','{}'); write('src/putanje/grade4.json','[]'); write('school/app/submissions.php','a');
  const before=tree();
  for(const path of ['docs/nalaz.md','dist/index.html','.github/workflows/pages.yml']) write(path,'različit');
  assert.deepEqual(differences(before,tree()),[]);
  write('src/putanje/grade4.json','[1]'); write('src/novi.ts','b');
  rmSync(join(dir,'school/app/submissions.php'));
  write('.github/workflows/school.yml','izmjena');
  const after=tree();
  assert.deepEqual(differences(before,after),[
    'samo drugi · ".github/workflows/school.yml"', 'samo ovaj · "school/app/submissions.php"',
    'samo drugi · "src/novi.ts"', 'razlika · "src/putanje/grade4.json"'
  ]);
  assert.equal(differences(new Map([['x','100644 blob x']]),new Map([['x','100755 blob x']])).length,1);
});
