import test from 'node:test';
import assert from 'node:assert/strict';
import { unzipSync, strFromU8 } from 'fflate';
import { buttonTrace,pulse,adcRows,adcControl,emptyMicro,microFeedback,microTables } from '../src/grade4/microComparison';
import {scenarios} from '../src/grade4/scenarios';
import {fresh,importDraft,jsonDraft} from '../src/grade4/drafts';
import {pathUnit} from '../src/grade4/catalog';
import {report} from '../src/grade4/report';

test('U2.2 uses the existing spacing model and settles the stable level before a coincident edge',()=>{
  const existing = new Function(scenarios.U2.source+';return korak;')();
  for (const width of [5,17,29,30,31,40,52]) {
    const input=pulse(width);
    const trace=buttonTrace(input);
    assert.deepEqual(buttonTrace(input),trace);
    const state={};
    for (const r of trace) {
      const expected=existing({vrijeme:r.ms,tipka:r.raw,filtar:30},state);
      assert.equal(r.edge,expected.prihvat);
      assert.equal(r.edgeCount,expected.broj);
    }
    assert.equal(trace.find(r=>r.edgeCount!==r.stableCount)?.ms,100);
    assert.equal(trace.find(r=>r.confirmed)?.ms,width>=30?130:undefined);
    assert.equal(trace.at(-1)!.stableCount,width>=30?1:0);
  }
  const bounce=buttonTrace([...pulse(5),{ms:117,high:true},{ms:125,high:false},{ms:130,high:true},{ms:170,high:false}]);
  assert.deepEqual(bounce.filter(r=>r.edge).map(r=>r.ms),[100,130]);
  assert.deepEqual(bounce.filter(r=>r.confirmed).map(r=>r.ms),[160]);
});

test('U1.2 tests the exact threshold and preserves the disabled output',()=>{
  const existing = new Function(scenarios.U1.source+';return korak;')();
  for(const r of [...adcRows,...adcControl])assert.equal(r.pwm,existing({adc:r.code},{}).PWM);
  assert.deepEqual(adcRows.map(r=>[r.strict,r.inclusive]),[[0,0],[0,153],[153,153]]);
  assert.deepEqual(adcControl.map(r=>r.inclusive),[170,0]);
});

test('U1.2 and U2.2 restore partial work and include completed traces in the same Word report',()=>{
  for(const id of ['U1.2','U2.2'] as const) {
    const old=fresh('us2',id);
    assert.equal(importDraft(jsonDraft(old),'us2',id).microWork,undefined);
    const partial={...emptyMicro,prediction:'Moje predviđanje',a:true};
    const draft={...old,microWork:partial};
    assert.deepEqual(importDraft(jsonDraft(draft),'us2',id).microWork,partial);
    assert.equal(microTables(id,partial).length,1);
    assert.ok(!microTables(id,partial)[0].headers.some(s=>s.startsWith('B ·')));
    const full={...partial,b:true,first:id==='U1.2'?'2457':'100',answer:id==='U1.2'?'170':'130',control:true,explanation:'Moje obrazloženje.'};
    assert.deepEqual(microFeedback(id,full),['Prvi različiti redak je točno označen.','Neovisna provjera potvrđuje tvoj odgovor.']);
    assert.ok(!microFeedback(id,{...full,first:'0'})[0].includes('točno označen'));
    const bytes=report({...draft,microWork:full},pathUnit('us2',id)!);
    const xml=strFromU8(unzipSync(bytes)['word/document.xml']);
    for(const entry of [full.prediction,full.explanation,...microTables(id,full).map(t=>t.caption)])assert.ok(xml.includes(entry));
    assert.deepEqual(importDraft(jsonDraft({...draft,microWork:full}),'us2',id).experiments,old.experiments);
  }
});

import {doorTrace,doorWires,doorTables,emptyDoor,readDoor} from '../src/grade4/doorTimer';
test('U3.2 preserves connections, timer limits and the 369/370 ms change at the same timestamp',()=>{
  const work={...emptyDoor,reader:doorWires[0],servo:doorWires[1],ground:doorWires[2],a:true,b:true,checkedEdge:true};
  const [paired,early,tied]=doorTables(work);
  const at=(rows:string[][],ms:string)=>rows.find(r=>r[0]===ms)!;
  assert.deepEqual(at(paired.rows,'270').slice(3),['150','90','Istek dozvole','150','0']);
  assert.deepEqual([at(paired.rows,'300')[4],at(paired.rows,'300')[7]],['90','0']);
  assert.deepEqual([at(paired.rows,'370')[4],at(paired.rows,'700')[4],at(paired.rows,'600')[7]],['0','0','0']);
  assert.deepEqual(at(early.rows,'370').slice(-2),['0','—']);
  assert.deepEqual(at(tied.rows,'370').slice(-2),['90','620']);
  assert.deepEqual(doorTrace(40,[[20,'A17']],[59,60]).slice(-2).map(r=>[r.counter,r.angle]),[[39,90],[40,0]]);
  assert.throws(()=>readDoor({...work,reader:''}));
  const d=fresh('us2','U3.2');
  assert.equal(importDraft(jsonDraft(d),'us2','U3.2').doorWork,undefined);
  d.doorWork=work;
  assert.deepEqual(importDraft(jsonDraft(d),'us2','U3.2').doorWork,work);
  const xml=strFromU8(unzipSync(report(d,pathUnit('us2','U3.2')!))['word/document.xml']);
  for(const text of ['OUT čitača','PWM upravljača',early.caption,tied.caption,'620'])assert.ok(xml.includes(text));
});
