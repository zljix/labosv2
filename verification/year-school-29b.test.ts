import {annualTopicTotals} from '../src/putanje/yearTotals';
import {trialFile,trialSnapshot} from '../src/grading/snapshot';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {thirdYear} from '../src/putanje/plan';
import {yearProfile,assessYear} from '../src/putanje/yearGrading';
import {annualContext,answerFile,noteFiles,switchYearPart,yearPart} from '../src/putanje/yearProject';
import {recipes} from '../src/putanje/yearRecipes';
import {starter} from './dvosati-fixture';
import registry from '../school/grader/profiles.json';
import {gradeJob} from '../school/grader/official';
import {jobFor} from './school-contract-fixture';
import {practicalWork} from './bench-28c-fixture';
import {prepareStationWork} from './station-fixture';
import {stationExercise} from '../src/network/stationLab';
import {prepareMqttWork} from './mqtt-fixture';
import {mqttExercise} from '../src/network/mqttLab';
import {httpRecipe} from './http-fixture';
import {writeCapture} from './http-course-fixture';
import {parseProject,type Project} from '../src/project/model';
import {schoolSnapshot} from '../src/platform/schoolSync';

const catalog=JSON.parse(readFileSync('.build/school-catalog/catalog.json','utf8')).entries;
test('76 annual assignments have two usable editions and retain published rubrics',()=>{
  let count=0;
  for(const track of ['iot','us'] as const)for(const l of thirdYear(track)){
    const key=track+'/'+l.id,entry=catalog.find((e:{key:string})=>e.key===key);
    assert.deepEqual(new Set(entry.targets),new Set(['micropython','s3-cpp']));
    for(const target of entry.targets){
      const p=starter(track,l.id,target);
      if(!recipes[l.id])continue;
      const profile=yearProfile(key);
      assert.deepEqual(profile,registry.profiles.find(r=>r.id===entry.gradingSupport[target].profileId));
      assert.equal(profile.criteria.reduce((n,c)=>n+c.maxPoints,0),10);
      let working=p;
      for(const [i,r] of profile.contract.refs.entries()){
        working=switchYearPart(working,i);
        assert.equal(annualContext(working)?.active,i);
        assert.equal(JSON.parse(working.files['zbirka.json']).exercise,r.key.split('/')[1]);
        working.files['trag.txt']='dokaz '+i;
      }
      working=parseProject(JSON.parse(JSON.stringify(working)));
      for(const i of profile.contract.refs.keys())assert.equal(yearPart(working,i).files['trag.txt'],'dokaz '+i);
      count++;
    }
  }
  assert.equal(count,118);
});

test('each measurable condition and numerical answer can pass or fail independently',async()=>{
  for(const track of ['iot','us'] as const)for(const l of thirdYear(track).filter(l=>recipes[l.id])){
    const p=starter(track,l.id),key=track+'/'+l.id,profile=yearProfile(key);
    const n=profile.criteria.length;
    for(let mask=0;mask<2**n;mask++){
      p.files[answerFile]=mask&(1<<(n-1))?String(recipes[l.id][3]).replace('.',','):'-9999';
      const report=await assessYear(key,p,async parent=>({status:'evaluated',criteria:profile.contract.selected.flatMap((s,i)=>
        profile.contract.refs[s.part].key===parent?[{id:s.source,passed:!!(mask&(1<<i)),explanation:'Test izvornog kriterija.'}]:[])}));
      assert.deepEqual(report.criteria.map(c=>c.points),profile.criteria.map((c,i)=>mask&(1<<i)?c.maxPoints:0),key);
    }
  }
});
test('a change of active source retains both hours and removes credentials from inactive source snapshots',()=>{
  let p=starter('us','US1-20');
  p.files[noteFiles[0]]='Mjerenje';
  p.files['parametri.py']='API_KEY = "privatno"';
  p=switchYearPart(p,1);p.files[noteFiles[1]]='Potvrda';
  p=schoolSnapshot(p,{projectId:p.id} as any);
  assert(!JSON.stringify(p).includes('privatno'));
  assert.equal(yearPart(p,0).files['parametri.py'],'API_KEY = "UKLONJENO"');
  assert.equal(p.files[noteFiles[0]],'Mjerenje');assert.equal(p.files[noteFiles[1]],'Potvrda');
});
test('C4-01 gives partial credit only for the sign of the offset implemented in the submitted function',async()=>{
  const p=starter('us','C4-01'),profile=yearProfile('us/C4-01');
  p.files['ventil.py']=p.files['ventil.py'].replace(/return t(?: \+ pomak)?\n/,'return t + max(0, pomak)\n');
  p.files[trialFile(0)]=trialSnapshot(p);p.files[trialFile(1)]=trialSnapshot(p);
  const score=await gradeJob(jobFor(p,profile),{root:process.cwd()});
  assert.deepEqual(score.criteria.map((c:any)=>c.points),[4,0,0]);
});
function complete(p:Project,key:string) {
  const mqtt=mqttExercise(p),station=stationExercise(p);
  if(station)prepareStationWork(p,station);
  else if(mqtt)prepareMqttWork(p,mqtt);
  else if(key==='iot/V2.1')writeCapture(p,0,p,httpRecipe(p));
  else practicalWork(key,p);
}
for(const target of ['micropython','s3-cpp'])test('school worker replays complete annual assignments in '+target,
  {timeout:900000,skip:!process.env.LAB_TEST_YEAR_ALL || target==='s3-cpp'&&!process.env.LAB_S3_TOOLCHAIN_ROOT},async()=>{
    for(const track of ['iot','us'] as const)for(const l of thirdYear(track).filter(l=>recipes[l.id])){
      const profile=yearProfile(track+'/'+l.id);
      let p=starter(track,l.id,target);
      for(const [i,r] of profile.contract.refs.entries()){
        p=switchYearPart(p,i);if(['C1-07','US1-19','C4-01'].includes(l.id)){
          if(l.id==='C4-01'){
            const lib=target==='micropython'?'ventil.py':'ventil.h';
            p.files[lib]=p.files[lib].replace(/return t(?=;|\n)/,'return t + pomak');
          }
          p.files[trialFile(0)]=trialSnapshot(p);
          if(l.id==='US1-19')p.circuit.components[1].x+=20;
          p.files[trialFile(1)]=trialSnapshot(p);
        }else complete(p,r.key);
      }
      p.files[answerFile]=String(recipes[l.id][3]);
      const grade=await gradeJob(jobFor(p,profile),{root:process.cwd(),compile:true,s3Toolchain:process.env.LAB_S3_TOOLCHAIN_ROOT});
      assert.equal(grade.points,10,l.id+' '+JSON.stringify(grade));
    }
});

test('source topics retain ten points across a complete year and repeated assignments',()=>{
  const rows=thirdYear('iot').map((l,i)=>({student:{id:1,displayName:'Test'},assignment:{id:i+1,set:'iot',code:l.id},
    assessment:{points:10,maxPoints:10},submission:{id:i+1,submittedAt:'2026-10-10'}}));
  rows.push({...rows[0],assessment:{points:0,maxPoints:10},submission:{id:100,submittedAt:'2026-09-10'}});
  const totals=annualTopicTotals(rows);
  assert(totals.length>10 && totals.every(r=>r.points===10 && r.available===10 && r.hours===r.gradedHours));
  const partial=annualTopicTotals(rows.slice(0,1));
  assert.equal(partial.find(r=>r.topic==='P0')!.points,10);
  assert(partial.some(r=>r.gradedHours===0&&r.available===0));
});

test('US1-20 retains the chosen MQTT mode while changing parts, rejects a substituted topic',()=>{
  let p=switchYearPart(starter('us','US1-20'),1);
  const identity=JSON.parse(p.files['zbirka.json']);
  p.files['zbirka.json']=JSON.stringify({...identity,networkMode:'mqtt'});
  assert.equal(annualContext(p)?.active,1);
  p=switchYearPart(switchYearPart(p,2),1);
  assert.equal(JSON.parse(p.files['zbirka.json']).networkMode,'mqtt');
  p.files['zbirka.json']=JSON.stringify({...identity,exercise:'V2.4',networkMode:'mqtt'});
  assert.equal(annualContext(p),undefined);
});
