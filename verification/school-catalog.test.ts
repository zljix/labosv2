import {activeAssignableUnits} from '../src/grade4/catalog';
import {isGrade4,parseDocument,schoolDraft} from '../src/grade4/school';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseProject} from '../src/project/model';
import {prepareSchoolAssignment,readSchoolAssignment,SCHOOL_TASK_FILE} from '../src/platform/SchoolAssignment';
import {targetForProject} from '../src/lessons/ursCatalog';
import {parsePlcProject} from '../src/plc/project';
import {parseR5Project} from '../src/plc/adapters/versioned-project';
import {labIds} from '../src/lessons/ursLab';
import {exportZip,importProject} from '../src/project/archive';

test('every frozen school starter opens as a new local project with its precise target and immutable task metadata',()=>{
  const catalog=JSON.parse(readFileSync('.build/school-catalog/catalog.json','utf8'));let count=0;
  for(const entry of catalog.entries)for(const target of entry.targets){
    const starter=JSON.parse(readFileSync('.build/school-catalog/'+entry.templates[target],'utf8'));
    if(isGrade4(entry.set)){const d=schoolDraft(parseDocument(starter));assert.equal(d.path,entry.set);assert.equal(d.unit,entry.lessonId);assert.equal(target,'postaja4');continue;}
    if(entry.set==='plc-r5'){const p=parseR5Project(starter);assert.equal(p.exercise,entry.lessonId);assert.equal(p.language,target==='plc-fbd'?'FBD':'LAD');assert.equal(p.rubric,2);assert.equal(entry.minutes,90);continue;}
    if(entry.set==='plc-r4'){const p=parsePlcProject(starter);assert.equal(p.exercise,entry.lessonId);assert.equal(p.language,target==='plc-fbd'?'FBD':'LAD');continue;}
    const definition={...entry};delete definition.templates;
    const assignment={id:1,className:'4.f',target,task:{id:1,version:1,definition,rubric:{criteria:[]}},starter};
    const copy=prepareSchoolAssignment(assignment,{id:3,displayName:'Učenik Primjer'});
    assert.notEqual(copy.id,starter.id);assert.equal(targetForProject(copy),target);assert.deepEqual(parseProject(copy),copy);
    assert.deepEqual(importProject(exportZip(copy),'school.zip'),copy);
    assert.equal(JSON.parse(copy.files[SCHOOL_TASK_FILE]).assignment.task.version,1);
    assert(readSchoolAssignment(copy));
    assert(!copy.files[SCHOOL_TASK_FILE].includes('"starter"'));
    assert.deepEqual(copy.circuit,starter.circuit);
    for(const key of Object.keys(starter.files))if(!['urs-vjezba.json','vjezba.json'].includes(key))assert.equal(copy.files[key],starter.files[key]);
    if(starter.radio)assert.deepEqual(copy.radio,starter.radio);
    ++count;
  }
  assert.equal(catalog.entries.filter((e:any)=>e.set==='plc-r4').length,10);
  assert.equal(catalog.entries.filter((e:any)=>e.set==='plc-r5').length,6);
  for (const path of ['iot2','us2'] as const) {
    const keys=catalog.entries.filter((entry:any)=>entry.set===path).map((entry:any)=>entry.key).sort();
    assert.deepEqual(keys,activeAssignableUnits(path).map(unit=>path+'/'+unit.id).sort());
    assert(keys.includes(path+'/Z1.3'));
    assert(keys.includes(path+'/Z1.4'));
  }
  const labs=catalog.entries.filter((e:{set:string})=>e.set==='urs-lv');
  assert.deepEqual(labs.map((e:{lessonId:string})=>e.lessonId),labIds);
  assert(labs.every((e:{variantTitle:string})=>e.variantTitle==='URS · P1–P3'));
  assert.equal(count,401+labIds.length+45+4+118);
  assert.equal(catalog.entries.filter((e:any)=>e.set==='urs').length,67);
  assert.equal(catalog.entries.filter((e:any)=>e.set==='introductory').length,5);
});

test('imported or locally edited school metadata cannot crash the simulator or confer server authority',()=>{
  const starter=JSON.parse(readFileSync('.build/school-catalog/gpio-button-micropython.json','utf8'));
  for(const value of ['not json',JSON.stringify({format:'labosv2-assignment-copy',version:1,assignment:{id:1,className:'4.f',task:{version:1,definition:{title:'Test',code:'URS01',goal:'',before:'',change:'',fault:''},rubric:{criteria:[null]}}}}),'x'.repeat(65537)]){
    starter.files[SCHOOL_TASK_FILE]=value;assert.equal(readSchoolAssignment(parseProject(starter)),undefined);
  }
});
