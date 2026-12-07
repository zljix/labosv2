import {test} from 'node:test';
import assert from 'node:assert/strict';
import {strFromU8,unzipSync} from 'fflate';
import {p1Cells,p1Get,p1Rows,p1WordRows,readP1Work,sampleAge,freshness} from '../src/grade4/p1Workshop';
import {usEvidence,usScenario} from '../src/grade4/usPracticum';
import {sequenceInputs} from '../src/grade4/scenarios';
import {fresh,importDraft,jsonDraft} from '../src/grade4/drafts';
import {report} from '../src/grade4/report';
import {pathUnit} from '../src/grade4/catalog';

test('P1 records the actual local alarm, last received resource and freshness across 60 seconds',()=>{
  const a = p1Rows('A',4), b = p1Rows('B',4), independent = p1Rows('N',4);
  assert.deepEqual(a.map(r=>r.moisture),[38,27,25,32]);
  assert.deepEqual(b.map(r=>r.age),[0,60,120,0]);
  assert.deepEqual(b.map(r=>r.remote?.id),[41,41,41,42]);
  assert.deepEqual(b.map(r=>r.alarm),[false,true,true,false]);
  assert.deepEqual(independent.map(r=>r.alarm),[false,true,true,true]);
  assert.match(p1Cells('B',b[1])[5],/60 s \/ svježe/);
  assert.match(p1Cells('B',b[2])[5],/120 s \/ zastarjelo/);
  assert.equal(freshness(sampleAge(60001,0)),'zastarjelo');
  assert.equal(freshness(sampleAge(1000,null)),'nema uzorka');
  assert.match(p1Get('B',{count:3,readId:41})!,/08:00 UTC · 38 %/);
  assert.equal(p1Get('B',{count:3,readId:42}),null);
  const evidence = {A:{count:4},B:{count:4,readId:42},N:{count:4}};
  assert.deepEqual(readP1Work(evidence),evidence);
  assert.throws(()=>readP1Work({B:{count:4}}));
  assert.throws(()=>readP1Work({A:{count:4},B:{count:3,readId:42}}));
  for (const path of ['iot2','us2'] as const) {
    const d=fresh(path,'Z6.4');
    assert.equal(d.p1Work,undefined);
    d.p1Work=evidence;
    const restored=importDraft(jsonDraft(d),path,'Z6.4');
    assert.deepEqual(p1WordRows(restored.p1Work),p1WordRows(evidence));
    const xml=strFromU8(unzipSync(report(restored,pathUnit(path,'Z6.4')!))['word/document.xml']);
    for (const value of ['P1','GET /mjerenja/42','120 s / zastarjelo','60 s / svježe'])assert.ok(xml.includes(value),value);
  }
});

test('U5.2 reports the first actual rejection phase, relay states, and no state disclosure on rejection',()=>{
  const scenario=usScenario('U5.2'), student=new Function('return ('+scenario.source+')')(), state={};
  const frames=sequenceInputs(scenario).map(input=>({input,output:student(input,state)}));
  const evidence=usEvidence('U5.2');
  assert.deepEqual(frames.map(f=>f.output.faza),['dopuštena radnja','provjera povjerenja','provjera ovlasti','provjera povjerenja']);
  assert.deepEqual(frames.map(f=>f.output.prije),[false,true,true,true]);
  assert.deepEqual(frames.map(f=>f.output.relej),[true,true,true,true]);
  assert.equal(student({...frames[1].input,radnja:'očitaj'},state).odgovor,'bez podatka o stanju');
  assert.equal(student({...frames[2].input,radnja:'očitaj'},state).odgovor,'uključen');
  assert.match(evidence.row(frames[1]).join(' '),/provjera povjerenja/);
  const legacy=evidence.row({input:frames[1].input,output:{odluka:'odbijeno',relej:true}});
  assert.equal(legacy[evidence.columns.indexOf('Faza odluke')],'—');
});
