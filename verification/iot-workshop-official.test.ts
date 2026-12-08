import test from 'node:test';
import assert from 'node:assert/strict';
import {answers,replay} from './iot-workshop-fixtures';
import {definitions,type WorkshopId} from '../src/grade4/iot/definitions';
import {firstEvidenceRow} from '../src/grade4/iot/work';
import {fresh} from '../src/grade4/drafts';
import {documentOf} from '../src/grade4/school';
import {gradeJob,digest} from '../school/grader/official';
import {publishedRubric,contractDigest} from '../school/grader/contract';
import registry from '../school/grader/profiles.json';

for(const id of Object.keys(answers) as WorkshopId[]){
  test(id+' · službena školska rubrika ponavlja predani program i drukčiji kontrolni ulaz',async()=>{
    const path=/^(U|PLC)/.test(id)?'us2':'iot2';
    const d=fresh(path,id);
    const w=d.iotWork!,initial=definitions[id].initial, solution=answers[id];
    const a=await replay(id,initial,0),b=await replay(id,solution,0);
    Object.assign(w,{source:solution,prediction:a[0].value,pairA:a[0].value,pairB:b[0].value,selected:firstEvidenceRow(a,b)});
    // The server derives every row from the submitted program. Local output is immaterial.
    w.captures={A:{source:initial,rows:[]},B:{source:solution,rows:[]},N:{source:solution,rows:[]}};
    const profile=registry.profiles.find(p=>p.taskKey===path+'/'+id)!;
    const rubric=publishedRubric(profile),projectJson=JSON.stringify(documentOf(d,'iot2-test'));
    const result=await gradeJob({format:'labosv2-grading-job',version:2,jobId:3,attemptId:4,revision:2,
      profileId:profile.id,checkerVersion:profile.checkerVersion,target:'postaja4',taskKey:profile.taskKey,seed:'a3'.repeat(32),
      projectJson,snapshotHash:digest(projectJson),rubric,rubricHash:'1'.repeat(64),rubricDigest:contractDigest(rubric),
      contractHash:contractDigest(profile.contract)},{root:process.cwd()});
    assert.equal(result.status,'evaluated',JSON.stringify(result));assert.equal(result.points,10,JSON.stringify(result));
  });
}
