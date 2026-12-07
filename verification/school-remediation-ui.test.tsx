import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {renderToStaticMarkup} from 'react-dom/server';
import {GradingReport} from '../src/platform/SchoolGrading';
import {gradingObservations} from '../src/platform/gradingObservations';
import registry from '../school/grader/profiles.json';
import {createR5Project} from '../src/plc/profiles/course-r5';
import {gradeR5} from '../src/plc/profiles/grade-r5';
import {captureR5Experiment,experimentTrace,firstR5Difference} from '../src/plc/adapters/experiments-r5';
import {initialR5Controls} from '../src/plc/profiles/r5';

const reports:any[]=[];
function collect(value:any){
  if(!value||typeof value!=='object')return;
  if(Array.isArray(value.samples)&&typeof value.profileId==='string')reports.push(value);
  else for(const v of Object.values(value))collect(v);
}
collect(JSON.parse(readFileSync('verification/fixtures/24o-report-samples.json','utf8')));
// The V2.1 server report records ten earned points through criteria, without sample rows.
reports.push(JSON.parse(readFileSync('verification/fixtures/26n-v21-report.json','utf8')));
reports.push(JSON.parse(readFileSync('verification/fixtures/27a-plc02-report.json','utf8')));
reports.push(JSON.parse(readFileSync('verification/fixtures/28c-us2-u9-report.json','utf8')));
// Saved results of the school worker for the published worksheet and pilot starters.
const worksheetReports = JSON.parse(readFileSync('verification/fixtures/28p-report-samples.json','utf8'));
reports.push(...worksheetReports);
// Worker results from the C4-01 partial-credit and Š-Z1.1 missing-evidence cases
// in year-school-29b.test.ts and year-school-29d-api.test.mjs, without job metadata.
const yearReports = JSON.parse(readFileSync('verification/fixtures/year-school-report-samples.json','utf8'));
reports.push(yearReports.annual,yearReports.physical);
// Live R5 rubric projection for UI regression. The official job and contract
// binding itself are exercised in plc-r5-school.test.ts.
const r5Profile=registry.profiles.find(p=>p.id==='R5-PLC01@2')!;
const on={...initialR5Controls(),main:true,s0:true};
let r5=createR5Project('PLC01','LAD',true);
r5.prediction={output:'1',lamp:'0',terminal:'H1-'};
r5.events=[{controls:on,cycles:1},{controls:{...on,START:true},cycles:1}];
r5=captureR5Experiment(r5,'A');
r5=captureR5Experiment({...r5,wires:r5.wires.filter(w=>!w.includes('H1-'))},'B');
const r5Result=gradeR5(r5);
const a=experimentTrace(r5.experiments!.A!),b=experimentTrace(r5.experiments!.B!),difference=firstR5Difference(a,b);
reports.push({profileId:r5Profile.id,status:'evaluated',points:r5Result.score,maxPoints:10,message:'Panel R5 · LAD',
  criteria:r5Profile.criteria.map((c,i)=>({...c,points:Number(r5Result.points[i].passed),passed:r5Result.points[i].passed,explanation:r5Result.points[i].detail})),
  provenance:{model:'PLC-700-R5',rubric:2,language:'LAD',engineVersion:'2.0.0',scanMs:100,
    experimentCycles:{A:a.length,B:b.length},firstDifferentCycle:difference?difference.index+1:null}});
test('renders saved reports from every published family using their recorded observations or criteria',()=>{
  assert(reports.length>=19);
  const families=new Set<string>();
  for(const report of reports){
    const schema=registry.profiles.find(p=>p.id===report.profileId);if(!schema)continue;
    families.add(schema.kind);
    const rows=gradingObservations(report);
    assert.equal(rows.length,report.samples?.length??0);
    const grading={points:report.points,maxPoints:report.maxPoints,status:report.status,profileId:report.profileId,report};
    // The school API withholds the total until the teacher reviews the manual criteria.
    const html=renderToStaticMarkup(<GradingReport grading={schema.kind==='physical-bench'
      ? {...grading,points:null,automaticPoints:report.points,stationReviewPending:true} : grading}/>);
    assert(!/undefined|NaN|Infinity/.test(html),report.profileId);
    if (worksheetReports.includes(report)) {
      assert(report.criteria.length > 0);
      assert.equal(report.criteria.reduce((sum:number, c:any) => sum + c.points, 0), report.points);
      assert(html.includes(report.points + ' / ' + report.maxPoints + ' potvrđenih bodova'));
      for (const criterion of report.criteria) {
        assert(html.includes(renderToStaticMarkup(<>{criterion.description}</>)), criterion.id);
        assert(html.includes(renderToStaticMarkup(<small>{criterion.explanation}</small>)), criterion.id);
      }
    }
    if(schema.kind==='collection'){
      assert.equal(report.points,10);
      assert.match(html,/10 \/ 10 potvrđenih bodova/);
      assert(!html.includes('Opažanja po scenarijima'));
      assert.equal(report.criteria.reduce((sum:number,c:any)=>sum+c.points,0),report.points);
      for(const c of report.criteria)assert(html.includes(c.description),c.id);
    }
    if(schema.kind==='plc-panel'){
      assert.match(html,/9 \/ 10 potvrđenih bodova/);
      assert.match(html,/Panel R4 · FBD/);
      assert.equal(report.criteria.length,10);
      assert.equal(report.criteria.filter((c:any)=>c.passed).length,9);
      assert(!html.includes('Opažanja po scenarijima'));
      for(const c of report.criteria)assert(html.includes(c.description),c.id);
      assert.match(html,/H1 · očekivano 1, opaženo 0/);
    }
    if(schema.kind==='plc-panel-r5'){
      assert.match(html,/9 \/ 10 potvrđenih bodova/);
      assert.match(html,/Panel R5 · LAD/);
      assert.match(html,/Pokus A: 2 ciklusa · Pokus B: 2 ciklusa/);
      assert.match(html,/Prvi različiti ciklus: 2/);
      assert.equal(report.criteria.length,10);
      assert.equal(report.criteria.filter((c:any)=>c.passed).length,9);
      assert(!html.includes('Opažanja po scenarijima'));
    }
    if(schema.kind==='grade4-station'){
      assert.match(html,/10 \/ 10 potvrđenih bodova/);
      assert.deepEqual(report.criteria.map((criterion:any)=>criterion.points),[3,3,2,2]);
      for(const criterion of report.criteria)assert(html.includes(criterion.description),criterion.id);
      assert.match(html,/Broj preklapanja A → B: 5 → 3/);
    }
    if(schema.kind==='annual-third'){
      assert.match(html,/4 \/ 10 potvrđenih bodova/);
      assert.deepEqual(report.criteria.map((c:any)=>c.points),[4,0,0]);
      for (const criterion of report.criteria) {
        assert(html.includes(renderToStaticMarkup(<>{criterion.description}</>)),criterion.id);
        assert(html.includes(renderToStaticMarkup(<small>{criterion.explanation}</small>)),criterion.id);
      }
    }
    if(schema.kind==='physical-bench'){
      assert.match(html,/Automatski potvrđeno 4 \/ 4 · 6 bodova čeka nastavnički pregled/);
      assert.equal((html.match(/Automatski · 2 \/ 2/g)??[]).length,2);
      assert.equal((html.match(/Nastavnik · čeka pregled/g)??[]).length,2);
      assert.match(html,/Treba priložiti: Shema, Fotografija sklopa/);
      assert(!html.includes('Nastavnik · 0 /'));
    }
    for(const [i,row] of rows.entries())if(typeof report.samples[i]?.passed!=='boolean')assert.equal(row.status,'recorded');
  }
  assert.deepEqual([...families].sort(),[...new Set(registry.profiles.map(p=>p.kind))].sort());
});
test('24P V1 edges are neutral observations, V3 position and PWM are distinct percentages, V4/V5 show humidity and angle',()=>{
  const find=(id:string)=>reports.find(r=>r.profileId===id&&r.points===10);
  const one=find('24O-v1-led-time@1');assert(one);
  const first=gradingObservations(one)[0];assert.equal(first.status,'recorded');assert(first.details.some(s=>s.includes('250 ms')));
  const three=find('24O-v3-adc-pwm@1');assert(three);
  const percent=gradingObservations({...three,samples:[{index:1,position:15,observedDuty:.1597,passed:true}]});
  assert(percent[0].details.includes('Položaj potenciometra: 15 %'));assert(percent[0].details.some(s=>s.startsWith('Opaženi radni omjer PWM-a: 15.97 %')));
  for(const id of ['24O-v4-aht-oled@1','24O-v5-regulator@1']){
    const report=find(id);assert(report);const text=gradingObservations(report).flatMap(v=>v.details).join(' ');
    assert(text.includes('°C'));assert(text.includes('% RH'));assert(!text.includes(' Pa'));if(id.includes('v5'))assert(text.includes('Kut:')||text.includes('kut:'));
  }
  const legacy=gradingObservations({profileId:'24B-analog-threshold@1',samples:[{position:.15,passed:true}]});assert(legacy[0].details.includes('Položaj potenciometra: 15 %'));
  const unknown=gradingObservations({profileId:'future-profile@99',samples:[{temperature:100,passed:false}]});assert.equal(unknown[0].status,'recorded');assert(!unknown[0].details.join(' ').includes('°C'));
});
