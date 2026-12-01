import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fourthYear} from '../src/putanje/plan';
import {stationKey,benchProfile,benchSpec,benchChecks,readBench} from '../src/putanje/stationWorksheet';
import {parseDocument,schoolDraft} from '../src/grade4/school';
import {readAttachments} from '../src/putanje/physical';
import {schoolYearCoverage} from '../scripts/year-school-coverage';
import registry from '../school/grader/profiles.json';
const entries=JSON.parse(readFileSync('.build/school-catalog/catalog.json','utf8')).entries;
test('all 63 physical slots have a school starter, equipment, units, evidence and a frozen hybrid rubric',()=>{
  const annual=schoolYearCoverage(entries);
  assert.equal(annual.length,238);assert(annual.every(r=>r[10]==='Zasebna dodjela'));
  for(const path of ['iot2','us2'] as const){
    const lessons=fourthYear(path).filter(l=>l.kind==='postaja');
    assert.equal(lessons.length,path==='iot2'?27:36);
    for(const l of lessons){
      const key=stationKey(path,l.id),spec=benchSpec(l.id)!;
      const e=entries.find((r:any)=>r.key===key);
      assert.equal(e.minutes,90);assert.equal(e.expected,l.proof);assert.deepEqual(e.bench,spec);
      assert(spec.equipment&&spec.point&&spec.unit&&spec.rows);
      const starter=JSON.parse(readFileSync('.build/school-catalog/'+e.templates.postaja4,'utf8'));
      const work=schoolDraft(parseDocument(starter));assert.equal(work.unit,l.id);assert.equal(work.path,path);
      const p=benchProfile(path,l.id);assert.deepEqual(registry.profiles.find(r=>r.id===p.id),p);
      assert.deepEqual(p.criteria.map(c=>c.maxPoints),[2,2,4,2]);
      assert(!benchChecks(l.id,work.bench!,[],work.note).complete);
    }
  }
});
test('raw coordinates, duplicate positions, limits, decimal relay comparison and missing attachment roles',()=>{
  const id='Š-Z1.1',rows=[{label:'Gore',first:'10',second:'100'},{label:'Sredina',first:'300',second:'230'},{label:'Dolje',first:'900',second:'800'}];
  const check=(rs=rows,result='890')=>benchChecks(id,readBench({rows:rs,result},id),[],'');
  assert(check().calculated);assert.deepEqual(check().missing,['Shema','Fotografija sklopa']);assert(!check(rows,'800').calculated);
  for(const first of ['4096',' ','-2','0.5'])assert(!check([{...rows[0],first},...rows.slice(1)]).complete);
  assert(!check([rows[0],rows[1],{...rows[0],label:'Treća'}]).complete);
  const relay=benchChecks('Š-U9.2',{rows:[{label:'Prije',first:'8',second:'9'},{label:'Poslije',first:'2',second:'4'}],result:'2'},
    readAttachments([{name:'trag.csv',data:'MQ==',role:'Trag simulacije'}]),'Usporedba');
  assert(relay.complete&&relay.calculated);assert.deepEqual(relay.missing,['Mjerenje releja']);
  assert(benchChecks('Š-U7.1',{rows:['1','2','3'].map(label=>({label,first:'3,5',second:'4,8'})),result:'1,3'},[],'').calculated);
});
