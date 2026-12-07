import {benchSpec,stationKey} from '../src/putanje/stationWorksheet';
import {yearCoverageCsv} from './year-school-coverage';
import {worksheetWord} from '../src/radni-listovi/word';
import {createStandalone,projects} from '../src/lessons/catalogProjects';
import {worksheetFor,starterCodes,starterFile,stages} from '../src/radni-listovi/catalog';
import {activeAssignableUnits,pathNames} from '../src/grade4/catalog';
import {fresh,previousProjectUnit} from '../src/grade4/drafts';
import {documentOf} from '../src/grade4/school';
import {schoolCollections} from './collection-school-starters';
import {planFor} from '../src/plc/lessonPlan';
import {course,diagnostics} from '../src/plc/course';
import {blankProject} from '../src/plc/project';
import {createR5Project,r5Course,r5LessonSteps} from '../src/plc/profiles/course-r5';
import {teachingLesson,URS_GUIDE_VERSION} from '../src/lessons/ursTeaching';
import {investigationAdvice,schoolInvestigationAdvice} from '../src/lessons/workflow';
import {readFileSync,writeFileSync,mkdirSync,rmSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {ursLessons,ursTargets,variantAvailable,createUrsProject,type UrsTarget} from '../src/lessons/ursCatalog';
import {parseProject,type Project} from '../src/project/model';
import {gradingSupport,gradingCoverage} from '../school/grader/coverage';
import {lessons,createLessonProject} from '../src/lessons/catalog';

// Private, reproducible starter snapshots. PHP never trusts a client-supplied
// lesson/rubric/template and publication copies these bytes into MySQL.
const directory=resolve('.build/school-catalog');
rmSync(directory,{recursive:true,force:true});mkdirSync(directory,{recursive:true});
const originalFetch=globalThis.fetch;
globalThis.fetch=async(input:any)=>{
  const path=String(input).replace(/^\/app\/[^/]+\//,'').replace(/^\/(zbirke|pokusi)\//,'$1/');
  if(path.startsWith('/')||path.includes('..'))throw Error('Nedopušten resurs školskog predloška.');
  return new Response(readFileSync(resolve('public',path)));
};
function stable(p:Project,key:string):Project {
  const hex=createHash('sha256').update(key).digest('hex');
  p.id=`${hex.slice(0,8)}-${hex.slice(8,12)}-4${hex.slice(13,16)}-a${hex.slice(17,20)}-${hex.slice(20,32)}`;
  p.createdAt=p.updatedAt='2026-11-15T00:00:00.000Z';p.revision=0;
  if(p.radio)p.radio.peer=stable(p.radio.peer,key+'/peer');
  return parseProject(p);
}
const entries=[];
try {
  for(const base of ursLessons)for(const variant of base.variants){
    const lesson=teachingLesson(base,variant.id,URS_GUIDE_VERSION);
    const targets=Object.keys(ursTargets).filter(t=>variantAvailable(variant,t as UrsTarget)) as UrsTarget[];
    const key=lesson.id+'/'+variant.id,templates:Record<string,string>={};
    for(const target of targets){
      const project=stable(await createUrsProject(lesson.id,variant.id,target),key+'/'+target);
      const filename=lesson.id+'-'+variant.id+'-'+target+'.json';
      writeFileSync(resolve(directory,filename),JSON.stringify(project));templates[target]=filename;
    }
    entries.push({set:'urs',key,lessonId:lesson.id,variantId:variant.id,code:'URS'+String(lesson.number).padStart(2,'0'),
      title:lesson.title,variantTitle:variant.title,minutes:lesson.minutes,goal:lesson.goal,before:lesson.before,
      guideVersion:URS_GUIDE_VERSION,concepts:lesson.concepts,change:investigationAdvice+' '+schoolInvestigationAdvice+' '+lesson.change,fault:lesson.fault,expected:lesson.expected,
      questions:lesson.questions,criteria:lesson.criteria,targets,templates,
      gradingSupport:Object.fromEntries(targets.map(target=>[target,gradingSupport(key,target)]))});
  }
  const drivers=Object.fromEntries(['aht10.py','ssd1306.py','servo.py'].map(n=>[n,readFileSync(resolve('public/drivers',n),'utf8')]));
  for(const lesson of lessons){
    const key='intro/'+lesson.id,filename='intro-'+lesson.id+'-micropython.json';
    // Keep the original missing connection and TODOs in student starters.
    const project=stable(createLessonProject(lesson.id,drivers),key+'/micropython');
    writeFileSync(resolve(directory,filename),JSON.stringify(project));
    entries.push({set:'introductory',key,lessonId:lesson.id,variantId:lesson.id,code:'V'+lesson.number,
      title:lesson.title,variantTitle:lesson.title,minutes:lesson.minutes,goal:lesson.goal,before:lesson.before,
      concepts:lesson.concepts.map(c=>[c.term,c.explanation]),change:lesson.steps.join('\n'),
      fault:lesson.tips.join(' '),expected:lesson.criteria.join(' '),questions:lesson.questions,criteria:lesson.criteria,
      targets:['micropython'],templates:{micropython:filename},gradingSupport:{micropython:gradingSupport(key,'micropython')}});
  }
  for await(const item of schoolCollections()){
    if(item.starter){const {filename,project,key}=item.starter;writeFileSync(resolve(directory,filename),JSON.stringify(stable(project,key)));}
    if(item.entry){
      const entry=item.entry;
      const support=Object.fromEntries(entry.targets.map(target=>[target,gradingSupport(entry.key,target)]));
      entries.push({...entry,gradingSupport:support});
    }
  }
  for(const entry of projects){
    const code=starterCodes[entry.key];
    const route=entry.route;
    if(!code?.startsWith('OP-') || (route.kind!=='example' && route.kind!=='core')) continue;
    const sheet=worksheetFor(entry.key)!;
    const key='izborni/'+code,templates:Record<string,string>={};
    const wordHash=(source?:string)=>createHash('sha256').update(worksheetWord(sheet,[],source)).digest('hex');
    const wordHashes:Record<string,string>={blank:wordHash()};
    const targets=entry.targets.filter((t):t is UrsTarget=>Object.hasOwn(ursTargets,t));
    for(const target of targets){
      const p=await createStandalone(route.kind,route.id,target,target);
      p.files[starterFile]=entry.key;
      wordHashes[target]=wordHash(p.title);
      const filename=code+'-'+target+'.json';
      writeFileSync(resolve(directory,filename),JSON.stringify(stable(p,key+'/'+target)));
      templates[target]=filename;
    }
    entries.push({set:'izborni',key,lessonId:code,variantId:entry.key,code,title:sheet.title,
      variantTitle:entry.title,minutes:90,goal:sheet.goal,before:sheet.example,change:sheet.proof,
      fault:sheet.probe!,expected:sheet.proof,concepts:stages(sheet),questions:[sheet.proof],
      criteria:[sheet.proof],targets,templates,wordHashes,gradingSupport:Object.fromEntries(targets.map(t=>[t,gradingSupport(key,t)]))});
  }
  for (const path of ['iot2','us2'] as const) {
    for (const u of activeAssignableUnits(path)) {
      const key=stationKey(path,u.id), spec=benchSpec(u.id),filename=key.replace('/','-')+'.json';
      writeFileSync(resolve(directory,filename),JSON.stringify(documentOf(fresh(path,u.id),'starter-'+path+'-'+u.id)));
      entries.push({set:path,key,lessonId:u.id,variantId:u.id,code:u.id,title:pathNames[path]+' · 4. razred',
        previousUnit:previousProjectUnit(path,u.id),variantTitle:u.title,goal:u.task,minutes:spec?90:u.sim*45,before:spec?spec.equipment+' · '+spec.point+' ('+spec.unit+')':u.concept,concepts:[[u.group,u.concept]],
        change:u.task,...(spec?{bench:spec}:{}),fault:'Ispitaj granični slučaj i zabilježi opaženi rezultat.',expected:u.proof,
        questions:[u.proof],criteria:u.id.includes('.')?gradingSupport(key,'postaja4').criteria.map(c=>c.description):['Funkcionalna učenička izmjena.','Ponovljiv pokus i granični slučaj.','Obrazloženje i dokaz iz vježbe.'],
        targets:['postaja4'],templates:{postaja4:filename},wordHashes:[],gradingSupport:{postaja4:gradingSupport(key,'postaja4')}});
    }
  }
  for(const lesson of course){
    const key='plc-r4/'+lesson.id,targets=['plc-lad','plc-fbd','plc-choice'],templates:Record<string,string>={};
    for(const target of targets){
      const filename=lesson.id+'-'+target+'.json';
      writeFileSync(resolve(directory,filename),JSON.stringify(blankProject(lesson.id,target==='plc-fbd'?'FBD':'LAD')));
      templates[target]=filename;
    }
    const plan=planFor(lesson.id),diagnostic=diagnostics[lesson.id],support=gradingSupport(key,targets[0]);
    entries.push({set:'plc-r4',key,lessonId:lesson.id,variantId:lesson.id,code:lesson.id,title:lesson.title,variantTitle:lesson.title,
      goal:lesson.goal,minutes:plan.minutes,before:'Vježba '+plan.number+' · '+plan.minutes+' min (2 × 45 min). '+lesson.concept,
      concepts:plan.parts.map(p=>[p.label+' · '+p.title+' · '+p.minutes+' min',p.activity+' '+p.evidence]),
      change:diagnostic.change,fault:diagnostic.task,
      expected:lesson.task,questions:[diagnostic.task],criteria:support.criteria.map(c=>c.description),targets,templates,wordHashes:[],
      gradingSupport:Object.fromEntries(targets.map(t=>[t,gradingSupport(key,t)]))});
  }
  for(const lesson of r5Course){
    const key='plc-r5/'+lesson.id,targets=['plc-lad','plc-fbd','plc-choice'],templates:Record<string,string>={};
    for(const target of targets){
      const filename='R5-'+lesson.id+'-'+target+'.json';
      writeFileSync(resolve(directory,filename),JSON.stringify(createR5Project(lesson.id,target==='plc-fbd'?'FBD':'LAD')));
      templates[target]=filename;
    }
    const support=gradingSupport(key,targets[0]),diagnostic=diagnostics[lesson.id];
    entries.push({set:'plc-r5',key,lessonId:lesson.id,variantId:lesson.id,code:lesson.id,
      title:'PLC-700 R5 · '+lesson.title,variantTitle:lesson.title,goal:lesson.task,minutes:90,
      before:'CPU 1214C AC/DC/RLY · KTP700 Basic PN · virtualni ciklus 100 ms. '+lesson.concept,
      concepts:r5LessonSteps.map(step=>[step.title+' · '+step.minutes+' min',step.activity]),
      change:'A: '+lesson.A+' B: '+lesson.B+' '+lesson.extra,fault:diagnostic.task,expected:lesson.task,
      questions:[diagnostic.task,'Usporedi oba traga i obrazloži prvi razlaz.'],
      criteria:support.criteria.map(c=>c.description),targets,templates,wordHashes:[],
      gradingSupport:Object.fromEntries(targets.map(t=>[t,gradingSupport(key,t)]))});
  }
}finally{globalThis.fetch=originalFetch;}
for(const e of entries){
  const key=e.set==='urs'?'guided/'+e.key:e.set==='urs-lv'?'lab/'+e.lessonId:e.key;
  const sheet=worksheetFor(key);
  if(sheet){
    e.code=sheet.code;
    Object.assign(e,{minutes:90});
    e.expected=sheet.proof;
    e.before='Radni list '+sheet.code+' · 90 min. '+e.before;
  }
}
writeFileSync(resolve(directory,'catalog.json'),JSON.stringify({format:'labosv2-school-catalog',version:1,
  sourceVersion:JSON.parse(readFileSync('package.json','utf8')).version,
  gradingSummary:gradingCoverage(JSON.parse(readFileSync('package.json','utf8')).version).summary,
  introductorySummary:gradingCoverage(JSON.parse(readFileSync('package.json','utf8')).version).introductorySummary,
  targets:{postaja4:'Simulirana postaja · 4. razred',...Object.fromEntries(Object.entries(ursTargets).map(([key,t])=>[key,t.label])),'plc-lad':'PLC · LAD','plc-fbd':'PLC · FBD','plc-choice':'LAD ili FBD po izboru učenika'},entries},null,2)+'\n');
writeFileSync('public/Pokrivenost_godisnjih_dvosata.csv',yearCoverageCsv(entries));
console.log('Školski katalog · '+entries.length+' dodjela.');
